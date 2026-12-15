-- =====================================================================================
-- Llegué / me fui: el técnico marca la entrada y la salida del local desde la app (ADR 094)
-- Aparte de la OT: sirve también cuando va a mirar algo sin OT. Cada marca guarda dónde estaba y a cuántos
-- metros del local. Es evidencia: solo INSERT (CLAUDE.md regla 4).
-- =====================================================================================

create table public.visitas_local (
  -- Lo genera la app: si la marca se hizo sin señal y se manda dos veces, entra una sola (idempotencia).
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id),
  local_id          uuid not null references public.locales (id),
  usuario_id        uuid not null references public.usuarios (id),
  tipo              text not null check (tipo in ('llegada', 'salida')),
  lat               numeric(9, 6) not null check (lat between -90 and 90),
  lng               numeric(9, 6) not null check (lng between -180 and 180),
  precision_m       numeric(7, 1) check (precision_m is null or precision_m between 0 and 100000),
  distancia_local_m integer check (distancia_local_m is null or distancia_local_m >= 0),
  simulada          boolean not null default false,
  -- Hora del celular (puede ser anterior si se marcó sin señal) y hora en que llegó a la base.
  registrada_en     timestamptz not null,
  recibida_en       timestamptz not null default now(),
  sin_conexion      boolean not null default false
);
create index visitas_local_usuario_idx on public.visitas_local (empresa_id, usuario_id, registrada_en desc);
create index visitas_local_fecha_idx on public.visitas_local (empresa_id, registrada_en desc);
create index visitas_local_local_idx on public.visitas_local (local_id, registrada_en desc);

create trigger inmutable before update or delete on public.visitas_local for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.visitas_local for each row execute function privado.auditar();

alter table public.visitas_local enable row level security;

-- Las ve quien sigue a los técnicos o audita visitas (de sus locales), y cada técnico las suyas.
create policy visitas_local_ver on public.visitas_local for select to authenticated
  using (privado.tiene_permiso('tecnicos.consultar_ubicacion', empresa_id)
      or privado.tiene_permiso('visitas.auditar', empresa_id, local_id)
      or (usuario_id = auth.uid() and privado.es_miembro(empresa_id)));

revoke all on public.visitas_local from anon, authenticated;
grant select on public.visitas_local to authenticated;

/*
 * Marca la llegada o la salida del técnico en un local. Exige la posición del momento.
 * - Llegada: no puede tener otra visita abierta (primero marca que se fue).
 * - Salida: tiene que haber marcado que llegó a ese mismo local.
 * - El mismo id dos veces (envío repetido sin señal) devuelve lo ya guardado.
 * También deja la posición como "accion" del técnico (mapa y avisos de llegada).
 */
create or replace function public.marcar_visita(
  p_id            uuid,
  p_local         uuid,
  p_tipo          text,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_simulada      boolean default false
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_local   public.locales;
  v_ultima  public.visitas_local;
  v_previa  public.visitas_local;
  v_dist    integer;
  v_nombre  text;
begin
  if p_id is null then
    raise exception 'Falta el identificador de la marca.' using errcode = '22023';
  end if;
  select * into v_previa from public.visitas_local where id = p_id;
  if found then
    if v_previa.usuario_id is distinct from v_usuario then
      raise exception 'No podés marcar esta visita.' using errcode = '42501';
    end if;
    return jsonb_build_object('id', v_previa.id, 'tipo', v_previa.tipo, 'distancia_local_m', v_previa.distancia_local_m,
                              'repetida', true);
  end if;

  if p_tipo not in ('llegada', 'salida') then
    raise exception 'Solo se marca la llegada o la salida.' using errcode = '22023';
  end if;
  select * into v_local from public.locales where id = p_local;
  if not found or v_usuario is null
     or not privado.tiene_permiso('ordenes.ejecutar', v_local.empresa_id, v_local.id, v_usuario) then
    raise exception 'No podés marcar visitas en este local.' using errcode = '42501';
  end if;
  if not v_local.activo then
    raise exception 'El local está dado de baja.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Hace falta tu ubicación para este paso. Prendé el GPS y probá de nuevo.' using errcode = '22023';
  end if;
  if p_precision is not null and (p_precision < 0 or p_precision > 100000) then
    raise exception 'La precisión de la ubicación no es válida.' using errcode = '22023';
  end if;
  if v_momento < now() - interval '7 days' then
    raise exception 'La marca es muy vieja.' using errcode = '22023';
  end if;

  -- Una visita abierta por técnico y empresa (se bloquea al técnico para que dos envíos no se crucen).
  perform 1 from public.usuarios where id = v_usuario for update;
  select * into v_ultima from public.visitas_local
   where empresa_id = v_local.empresa_id and usuario_id = v_usuario
   order by registrada_en desc, recibida_en desc limit 1;
  if p_tipo = 'llegada' and v_ultima.tipo = 'llegada' then
    select nombre into v_nombre from public.locales where id = v_ultima.local_id;
    if v_ultima.local_id = v_local.id then
      raise exception 'Ya marcaste que llegaste a %.', v_nombre using errcode = '22023';
    end if;
    raise exception 'Primero marcá que te fuiste de %.', v_nombre using errcode = '22023';
  end if;
  if p_tipo = 'salida' and (v_ultima.id is null or v_ultima.tipo <> 'llegada' or v_ultima.local_id <> v_local.id) then
    raise exception 'No marcaste que llegaste a este local.' using errcode = '22023';
  end if;
  if p_tipo = 'salida' and v_momento < v_ultima.registrada_en then
    raise exception 'La salida no puede ser antes de la llegada.' using errcode = '22023';
  end if;

  if v_local.lat is not null then
    v_dist := round(privado.distancia_m(round(p_lat, 6), round(p_lng, 6), v_local.lat, v_local.lng));
  end if;

  insert into public.visitas_local (id, empresa_id, local_id, usuario_id, tipo, lat, lng, precision_m,
    distancia_local_m, simulada, registrada_en, sin_conexion)
  values (p_id, v_local.empresa_id, v_local.id, v_usuario, p_tipo, round(p_lat, 6), round(p_lng, 6),
    round(p_precision, 1), v_dist, coalesce(p_simulada, false), v_momento, v_momento < now() - interval '2 minutes');

  -- También queda como posición del técnico (mapa de seguimiento y avisos de entregas cerca).
  perform public.registrar_ubicacion(v_local.empresa_id, round(p_lat, 6), round(p_lng, 6), p_precision, v_momento,
    'accion', coalesce(p_simulada, false));

  return jsonb_build_object('id', p_id, 'tipo', p_tipo, 'distancia_local_m', v_dist, 'repetida', false);
end;
$$;

revoke all on function public.marcar_visita(uuid, uuid, text, numeric, numeric, numeric, timestamptz, boolean) from public, anon;
grant execute on function public.marcar_visita(uuid, uuid, text, numeric, numeric, numeric, timestamptz, boolean) to authenticated;
