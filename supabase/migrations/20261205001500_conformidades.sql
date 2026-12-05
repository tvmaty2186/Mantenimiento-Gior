-- =====================================================================================
-- Conformidad del encargado del local (RF-TCK-06, RF-APP-09, doc 07 §1, ADR 023).
-- · conformidades (evidencia inmutable): quién firma, si está conforme, calificación, comentario,
--   la firma dibujada (trazos en JSON, sin Storage) o "firma escrita" (el nombre, para quien no puede dibujar),
--   hora del servidor y huella SHA-256 del contenido.
-- · Se firma de dos maneras, siempre con public.firmar_conformidad():
--   a) El encargado, con su sesión, desde el ticket (OT en curso o finalizada de su local).
--   b) En el celular del técnico asignado, con la OT en curso: el encargado escribe su nombre y firma.
-- · Una corrección es una firma nueva: la última es la que vale. Nada se edita ni se borra.
-- =====================================================================================

-- Trazos: lista de trazos; cada trazo, lista de puntos [x, y] enteros en un lienzo de 600 × 200.
create or replace function privado.firma_valida(p_firma jsonb)
returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
  v_trazo  jsonb;
  v_punto  jsonb;
  v_puntos integer := 0;
begin
  if p_firma is null or jsonb_typeof(p_firma) <> 'array' or jsonb_array_length(p_firma) not between 1 and 60
     or octet_length(p_firma::text) > 65536 then
    return false;
  end if;
  for v_trazo in select value from jsonb_array_elements(p_firma) loop
    if jsonb_typeof(v_trazo) <> 'array' or jsonb_array_length(v_trazo) not between 1 and 2000 then
      return false;
    end if;
    for v_punto in select value from jsonb_array_elements(v_trazo) loop
      if jsonb_typeof(v_punto) <> 'array' or jsonb_array_length(v_punto) <> 2
         or jsonb_typeof(v_punto -> 0) <> 'number' or jsonb_typeof(v_punto -> 1) <> 'number'
         or (v_punto ->> 0)::numeric not between 0 and 600 or (v_punto ->> 1)::numeric not between 0 and 200 then
        return false;
      end if;
      v_puntos := v_puntos + 1;
    end loop;
  end loop;
  -- Un punto suelto o un garabato mínimo no es una firma.
  return v_puntos between 10 and 6000;
end;
$$;

create table public.conformidades (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references public.empresas (id),
  ot_id               uuid not null references public.ordenes_trabajo (id),
  local_id            uuid not null references public.locales (id),
  firmante_usuario_id uuid references public.usuarios (id),
  nombre_firmante     text not null check (length(trim(nombre_firmante)) between 2 and 120),
  cargo               text check (cargo is null or length(cargo) <= 80),
  conforme            boolean not null,
  calificacion        smallint check (calificacion between 1 and 5),
  comentario          text check (comentario is null or length(comentario) <= 1000),
  firma               jsonb,
  firma_escrita       boolean not null default false,
  estado_ot           public.estado_ot not null,
  registrado_por      uuid not null references public.usuarios (id),
  hora_servidor       timestamptz not null default now(),
  hash_contenido      text not null check (hash_contenido ~ '^[0-9a-f]{64}$'),
  creado_en           timestamptz not null default now(),
  check (firma_escrita or firma is not null),
  check (firma is null or privado.firma_valida(firma)),
  -- Sin conformidad hay que decir qué estuvo mal.
  check (conforme or length(trim(coalesce(comentario, ''))) >= 3)
);
create index conformidades_ot_idx on public.conformidades (ot_id, hora_servidor desc);
create index conformidades_empresa_idx on public.conformidades (empresa_id, local_id);

create trigger inmutable before update or delete on public.conformidades
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.conformidades
  for each row execute function privado.auditar();

alter table public.conformidades enable row level security;
create policy conformidades_ver on public.conformidades for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id)
         or privado.tiene_permiso('tickets.firmar_conformidad', empresa_id, local_id));
-- Sin políticas de insert/update/delete: solo se escribe con public.firmar_conformidad().
revoke all on public.conformidades from anon, authenticated;
grant select on public.conformidades to authenticated;

-- OT a la que se le puede pedir conformidad, para quien firma desde el ticket (el encargado no ve las OT).
create or replace function public.ot_para_conformidad(p_ot uuid)
returns table (numero integer, titulo text, estado public.estado_ot, local_id uuid, puede_firmar boolean)
language sql stable security definer
set search_path = ''
as $$
  select o.numero, o.titulo, o.estado, o.local_id,
         o.estado in ('en_curso', 'finalizada')
           and (privado.tiene_permiso('tickets.firmar_conformidad', o.empresa_id, o.local_id)
                or (o.estado = 'en_curso' and privado.asignado_a_ot(o.id) is not null
                    and privado.puede_en_ot('ordenes.ejecutar', o.id)))
  from public.ordenes_trabajo o
  where o.id = p_ot
    and (privado.puede_en_ot('ordenes.ver', o.id)
         or privado.tiene_permiso('tickets.firmar_conformidad', o.empresa_id, o.local_id));
$$;

create or replace function public.firmar_conformidad(
  p_ot            uuid,
  p_nombre        text,
  p_cargo         text,
  p_conforme      boolean,
  p_calificacion  integer,
  p_comentario    text,
  p_firma         jsonb,
  p_firma_escrita boolean default false
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot       public.ordenes_trabajo;
  v_encargado boolean;
  v_tecnico  boolean;
  v_id       uuid := gen_random_uuid();
  v_hora     timestamptz := now();
  v_nombre   text := trim(coalesce(p_nombre, ''));
  v_cargo    text := nullif(trim(coalesce(p_cargo, '')), '');
  v_coment   text := nullif(trim(coalesce(p_comentario, '')), '');
  v_firma    jsonb := case when coalesce(p_firma_escrita, false) then null else p_firma end;
begin
  if auth.uid() is null then
    raise exception 'Iniciá sesión para firmar.' using errcode = '42501';
  end if;
  select * into v_ot from public.ordenes_trabajo where id = p_ot;
  if not found then
    raise exception 'No tenés permiso para firmar esta conformidad.' using errcode = '42501';
  end if;
  v_encargado := privado.tiene_permiso('tickets.firmar_conformidad', v_ot.empresa_id, v_ot.local_id);
  v_tecnico := privado.asignado_a_ot(v_ot.id) is not null and privado.puede_en_ot('ordenes.ejecutar', v_ot.id);
  if not (v_encargado or v_tecnico) then
    raise exception 'No tenés permiso para firmar esta conformidad.' using errcode = '42501';
  end if;
  if v_ot.estado not in ('en_curso', 'finalizada') or (not v_encargado and v_ot.estado <> 'en_curso') then
    raise exception 'La conformidad se firma con la OT en curso o recién finalizada.' using errcode = '22023';
  end if;
  if not coalesce(p_firma_escrita, false) and not privado.firma_valida(p_firma) then
    raise exception 'Dibujá la firma en el recuadro.' using errcode = '22023';
  end if;
  if length(v_nombre) < 2 then
    raise exception 'Escribí el nombre de quien firma.' using errcode = '22023';
  end if;
  if not p_conforme and length(coalesce(v_coment, '')) < 3 then
    raise exception 'Contá qué quedó mal.' using errcode = '22023';
  end if;

  insert into public.conformidades (
    id, empresa_id, ot_id, local_id, firmante_usuario_id, nombre_firmante, cargo, conforme, calificacion, comentario,
    firma, firma_escrita, estado_ot, registrado_por, hora_servidor, hash_contenido)
  values (
    v_id, v_ot.empresa_id, v_ot.id, v_ot.local_id,
    -- Si firma con su sesión es él; en el celular del técnico, el firmante no tiene sesión.
    case when v_encargado then auth.uid() end,
    v_nombre, v_cargo, p_conforme, p_calificacion, v_coment, v_firma, coalesce(p_firma_escrita, false), v_ot.estado,
    auth.uid(), v_hora,
    encode(sha256(convert_to(concat_ws('|', v_id, v_ot.id, v_nombre, v_cargo, p_conforme, p_calificacion, v_coment,
                                       v_firma::text, coalesce(p_firma_escrita, false), auth.uid(), v_hora), 'UTF8')), 'hex'));

  perform privado.emitir_evento('conformidad.firmada', 'conformidades', v_id, v_ot.empresa_id,
    jsonb_build_object('ot_id', v_ot.id, 'conforme', p_conforme, 'calificacion', p_calificacion));
  return v_id;
end;
$$;

revoke all on function public.firmar_conformidad(uuid, text, text, boolean, integer, text, jsonb, boolean) from public, anon;
grant execute on function public.firmar_conformidad(uuid, text, text, boolean, integer, text, jsonb, boolean) to authenticated;
revoke all on function public.ot_para_conformidad(uuid) from public, anon;
grant execute on function public.ot_para_conformidad(uuid) to authenticated;
