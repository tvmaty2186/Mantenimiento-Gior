-- =====================================================================================
-- Cierre de la OT desde la app (ADR 149): el técnico completa todo en la pantalla de la OT y al finalizar
-- manda, de una sola vez, el comentario, los materiales usados, la firma del local (o por qué no firmó nadie)
-- y su propia firma.
-- · cierres_ot y ot_materiales_usados: evidencia inmutable (solo INSERT, por public.finalizar_ot_app()).
-- · public.finalizar_ot_app(): exige formularios enviados, firma del técnico y firma del local o motivo; firma la
--   conformidad, guarda el cierre y finaliza con el sello de ubicación. Idempotente (sirve para la cola sin señal).
-- · public.materiales_entregados_ot(): lo entregado al técnico para esa OT (de las solicitudes de la OT).
-- =====================================================================================

create table public.cierres_ot (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null references public.empresas (id),
  ot_id                 uuid not null references public.ordenes_trabajo (id),
  tecnico_id            uuid not null references public.usuarios (id),
  comentario            text check (comentario is null or length(comentario) <= 2000),
  firma_tecnico         jsonb not null check (privado.firma_valida(firma_tecnico)),
  conformidad_id        uuid references public.conformidades (id),
  motivo_sin_firma      text check (motivo_sin_firma is null or length(trim(motivo_sin_firma)) between 3 and 500),
  hora_dispositivo      timestamptz,
  creado_en             timestamptz not null default now(),
  creado_por            uuid default auth.uid(),
  check ((conformidad_id is null) <> (motivo_sin_firma is null))
);
create index cierres_ot_ot_idx on public.cierres_ot (ot_id, creado_en desc);

create table public.ot_materiales_usados (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id),
  ot_id             uuid not null references public.ordenes_trabajo (id),
  cierre_id         uuid not null references public.cierres_ot (id),
  solicitud_item_id uuid references public.solicitud_items (id),
  descripcion       text not null check (length(trim(descripcion)) between 1 and 120),
  unidad            text not null default 'u' check (length(trim(unidad)) between 1 and 12),
  cantidad          numeric(12, 2) not null check (cantidad > 0 and cantidad <= 9999999),
  orden             smallint not null default 0,
  creado_en         timestamptz not null default now(),
  creado_por        uuid default auth.uid()
);
create index ot_materiales_usados_cierre_idx on public.ot_materiales_usados (cierre_id, orden);
create index ot_materiales_usados_ot_idx on public.ot_materiales_usados (ot_id);

create trigger impedir_cambios before update or delete on public.cierres_ot
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.cierres_ot
  for each row execute function privado.auditar();
create trigger impedir_cambios before update or delete on public.ot_materiales_usados
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.ot_materiales_usados
  for each row execute function privado.auditar();

alter table public.cierres_ot enable row level security;
alter table public.ot_materiales_usados enable row level security;
create policy cierres_ot_ver on public.cierres_ot for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id));
create policy ot_materiales_usados_ver on public.ot_materiales_usados for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id));
revoke all on public.cierres_ot, public.ot_materiales_usados from anon, authenticated;
grant select on public.cierres_ot, public.ot_materiales_usados to authenticated;

-- Lo entregado (entregas firmadas) al técnico para la OT, renglón por renglón de las solicitudes de la OT.
create or replace function public.materiales_entregados_ot(p_ot uuid)
returns table (solicitud_item_id uuid, descripcion text, unidad text, entregado numeric)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.descripcion, i.unidad, sum(se.cantidad)
  from public.solicitudes s
  join public.solicitud_items i on i.solicitud_id = s.id
  join public.solicitud_entregas se on se.item_id = i.id
  join public.entregas_programadas e on e.id = se.entrega_id and e.estado = 'entregada'
  where s.ot_id = p_ot
    and privado.puede_en_ot('ordenes.ver', p_ot)
  group by i.id, i.descripcion, i.unidad, i.orden, s.creado_en
  order by s.creado_en, i.orden;
$$;

/*
 * Finalizar la OT con su cierre. p_cierre:
 *   { "comentario": text?, "firma_tecnico": trazos,
 *     "materiales": [{ "solicitud_item_id"?: uuid, "descripcion", "unidad"?, "cantidad" }],
 *     "firma_local": { "nombre", "conforme", "comentario"?, "firma"?: trazos, "firma_escrita"?: bool } | null,
 *     "motivo_sin_firma": text? }
 * Devuelve {"estado": "aplicada"|"rechazada", "version", "mensaje"}; la misma operación dos veces no se aplica dos veces.
 */
create or replace function public.finalizar_ot_app(
  p_operacion uuid,
  p_ot        uuid,
  p_cierre    jsonb,
  p_lat       numeric,
  p_lng       numeric,
  p_precision numeric,
  p_simulada  boolean,
  p_hora      timestamptz
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_previa      public.operaciones;
  v_ot          public.ordenes_trabajo;
  v_version     integer;
  v_resultado   jsonb;
  v_estado      public.estado_operacion;
  v_cierre      uuid := gen_random_uuid();
  v_conformidad uuid;
  v_local       jsonb := nullif(p_cierre -> 'firma_local', 'null'::jsonb);
  v_motivo      text := nullif(trim(coalesce(p_cierre ->> 'motivo_sin_firma', '')), '');
  v_comentario  text := nullif(trim(coalesce(p_cierre ->> 'comentario', '')), '');
  v_materiales  jsonb := coalesce(nullif(p_cierre -> 'materiales', 'null'::jsonb), '[]'::jsonb);
  v_m           jsonb;
  v_n           integer := 0;
  v_item        uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que ingresar de nuevo.' using errcode = '42501';
  end if;
  if p_operacion is null or p_hora is null or p_cierre is null or jsonb_typeof(p_cierre) <> 'object' then
    raise exception 'Faltan datos para finalizar.' using errcode = '22023';
  end if;
  select * into v_previa from public.operaciones where operacion_id = p_operacion;
  if found then
    if v_previa.usuario_id is distinct from auth.uid() then
      raise exception 'Esa acción no es tuya.' using errcode = '42501';
    end if;
    return v_previa.resultado;  -- Ya se había recibido: no se aplica otra vez.
  end if;

  begin
    select * into v_ot from public.ordenes_trabajo o where o.id = p_ot;
    if v_ot.id is null or not privado.puede_en_ot('ordenes.ver', p_ot) then
      raise exception 'No tenés permiso para cambiar esta OT.' using errcode = '42501';
    end if;
    if privado.asignado_a_ot(p_ot) is null or not privado.puede_en_ot('ordenes.ejecutar', p_ot) then
      raise exception 'Solo un técnico asignado puede ejecutar esta OT.' using errcode = '42501';
    end if;
    if v_ot.estado <> 'en_curso' then
      raise exception 'La OT no está en curso: no se puede finalizar.' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.ot_formularios f
      left join public.respuestas_formulario r on r.ot_formulario_id = f.id
      where f.ot_id = p_ot and coalesce(r.estado::text, '') <> 'enviada'
    ) then
      raise exception 'Falta completar y mandar los formularios de la OT.' using errcode = '22023';
    end if;
    if not privado.firma_valida(p_cierre -> 'firma_tecnico') then
      raise exception 'Falta tu firma.' using errcode = '22023';
    end if;
    if v_local is null and (v_motivo is null or length(v_motivo) < 3) then
      raise exception 'Falta la firma del local o contar por qué no firmó nadie.' using errcode = '22023';
    end if;
    if length(v_comentario) > 2000 then
      raise exception 'El comentario puede tener hasta 2000 caracteres.' using errcode = '22023';
    end if;
    if jsonb_typeof(v_materiales) <> 'array' or jsonb_array_length(v_materiales) > 100 then
      raise exception 'La lista de materiales no es válida.' using errcode = '22023';
    end if;

    if v_local is not null then
      v_conformidad := public.firmar_conformidad(
        p_ot, v_local ->> 'nombre', null, coalesce((v_local ->> 'conforme')::boolean, true), null,
        v_local ->> 'comentario', v_local -> 'firma', coalesce((v_local ->> 'firma_escrita')::boolean, false));
      v_motivo := null;
    end if;

    insert into public.cierres_ot (id, empresa_id, ot_id, tecnico_id, comentario, firma_tecnico, conformidad_id,
                                   motivo_sin_firma, hora_dispositivo)
    values (v_cierre, v_ot.empresa_id, p_ot, auth.uid(), v_comentario, p_cierre -> 'firma_tecnico', v_conformidad,
            v_motivo, least(p_hora, now()));

    for v_m in select value from jsonb_array_elements(v_materiales) loop
      v_item := nullif(v_m ->> 'solicitud_item_id', '')::uuid;
      if v_item is not null and not exists (
        select 1 from public.solicitud_items i join public.solicitudes s on s.id = i.solicitud_id
        where i.id = v_item and s.ot_id = p_ot
      ) then
        raise exception 'Uno de los materiales no es de esta OT.' using errcode = '22023';
      end if;
      insert into public.ot_materiales_usados (empresa_id, ot_id, cierre_id, solicitud_item_id, descripcion, unidad, cantidad, orden)
      values (v_ot.empresa_id, p_ot, v_cierre, v_item, trim(coalesce(v_m ->> 'descripcion', '')),
              coalesce(nullif(trim(coalesce(v_m ->> 'unidad', '')), ''), 'u'), (v_m ->> 'cantidad')::numeric, v_n);
      v_n := v_n + 1;
    end loop;

    v_version := privado.cambiar_estado_con_sello(p_ot, 'finalizada', null, v_ot.version, p_lat, p_lng, p_precision,
                                                  p_simulada, p_hora);
    v_estado := 'aplicada';
    v_resultado := jsonb_build_object('estado', 'aplicada', 'version', v_version);
  exception when others then
    v_estado := 'rechazada';
    v_resultado := jsonb_build_object('estado', 'rechazada', 'mensaje',
      case when sqlstate in ('23514', '23502', '22P02', '22003') then 'Revisá los materiales: hay uno sin nombre o con una cantidad que no vale.'
           else sqlerrm end);
  end;

  insert into public.operaciones (operacion_id, usuario_id, tipo, estado, resultado, hora_dispositivo)
  values (p_operacion, auth.uid(), 'ot.cierre', v_estado, v_resultado, p_hora);
  return v_resultado;
end;
$$;

revoke all on function public.materiales_entregados_ot(uuid) from public, anon;
grant execute on function public.materiales_entregados_ot(uuid) to authenticated;
revoke all on function public.finalizar_ot_app(uuid, uuid, jsonb, numeric, numeric, numeric, boolean, timestamptz) from public, anon;
grant execute on function public.finalizar_ot_app(uuid, uuid, jsonb, numeric, numeric, numeric, boolean, timestamptz) to authenticated;
