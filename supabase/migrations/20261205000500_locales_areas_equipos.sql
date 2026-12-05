-- =====================================================================================
-- Fase 1 – Estructura: ubicación de locales, áreas de gestión, equipos y traslados.
-- Ver docs/05-modelo-de-datos.md §2 y §6.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Locales: datos de contacto y ubicación (con radio de tolerancia y estado de validación)
-- -------------------------------------------------------------------------------------
create type public.origen_ubicacion as enum ('panel', 'tecnico');
create type public.estado_ubicacion as enum ('sin_ubicacion', 'provisoria', 'validada');

alter table public.locales
  add column telefono               text check (telefono is null or length(telefono) <= 40),
  add column horario                text check (horario is null or length(horario) <= 120),
  add column lat                    numeric(9, 6) check (lat is null or lat between -90 and 90),
  add column lng                    numeric(9, 6) check (lng is null or lng between -180 and 180),
  add column radio_m                integer not null default 150 check (radio_m between 20 and 2000),
  add column ubicacion_origen       public.origen_ubicacion,
  add column ubicacion_estado       public.estado_ubicacion not null default 'sin_ubicacion',
  add column ubicacion_precision_m  numeric(7, 1) check (ubicacion_precision_m is null or ubicacion_precision_m >= 0),
  add column ubicacion_cargada_por  uuid,
  add column ubicacion_cargada_en   timestamptz,
  add column ubicacion_validada_por uuid,
  add column ubicacion_validada_en  timestamptz,
  add constraint locales_lat_lng_juntos check ((lat is null) = (lng is null));

-- Los datos de ubicación los completa el servidor, nunca el cliente:
-- · Al cargar o cambiar coordenadas: quién, cuándo y de dónde (panel / técnico).
--   Quien tiene `locales.validar_ubicacion` y la carga desde el panel la deja validada; si no, queda provisoria.
-- · Validar una ubicación provisoria (sin moverla) exige `locales.validar_ubicacion`.
-- · El origen "técnico" solo lo puede poner la función de captura de la app (variable app.origen_ubicacion).
create or replace function privado.gestionar_ubicacion_local()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cambio_coordenadas boolean :=
    tg_op = 'INSERT' or new.lat is distinct from old.lat or new.lng is distinct from old.lng;
  v_origen public.origen_ubicacion :=
    coalesce(nullif(current_setting('app.origen_ubicacion', true), ''), 'panel')::public.origen_ubicacion;
  v_puede_validar boolean := privado.tiene_permiso('locales.validar_ubicacion', new.empresa_id, new.id);
begin
  if v_cambio_coordenadas then
    if new.lat is null then
      new.ubicacion_estado       := 'sin_ubicacion';
      new.ubicacion_origen       := null;
      new.ubicacion_precision_m  := null;
      new.ubicacion_cargada_por  := null;
      new.ubicacion_cargada_en   := null;
      new.ubicacion_validada_por := null;
      new.ubicacion_validada_en  := null;
    else
      new.ubicacion_origen      := v_origen;
      new.ubicacion_cargada_por := auth.uid();
      new.ubicacion_cargada_en  := now();
      if v_origen = 'panel' then
        new.ubicacion_precision_m := null;
      end if;
      if v_origen = 'panel' and v_puede_validar then
        new.ubicacion_estado       := 'validada';
        new.ubicacion_validada_por := auth.uid();
        new.ubicacion_validada_en  := now();
      else
        new.ubicacion_estado       := 'provisoria';
        new.ubicacion_validada_por := null;
        new.ubicacion_validada_en  := null;
      end if;
    end if;
    return new;
  end if;

  -- Sin cambio de coordenadas: los campos de ubicación no se tocan desde el cliente…
  new.ubicacion_origen      := old.ubicacion_origen;
  new.ubicacion_precision_m := old.ubicacion_precision_m;
  new.ubicacion_cargada_por := old.ubicacion_cargada_por;
  new.ubicacion_cargada_en  := old.ubicacion_cargada_en;

  -- …salvo validar una ubicación provisoria.
  if new.ubicacion_estado is distinct from old.ubicacion_estado then
    if old.ubicacion_estado = 'provisoria' and new.ubicacion_estado = 'validada' then
      if not v_puede_validar then
        raise exception 'No tenés permiso para validar ubicaciones de locales.'
          using errcode = '42501';
      end if;
      new.ubicacion_validada_por := auth.uid();
      new.ubicacion_validada_en  := now();
    else
      raise exception 'El estado de la ubicación lo calcula el sistema.'
        using errcode = '22023', hint = 'estado_ubicacion';
    end if;
  else
    new.ubicacion_validada_por := old.ubicacion_validada_por;
    new.ubicacion_validada_en  := old.ubicacion_validada_en;
  end if;
  return new;
end;
$$;

create trigger ubicacion before insert or update on public.locales
  for each row execute function privado.gestionar_ubicacion_local();

create index locales_ubicacion_estado_idx on public.locales (empresa_id, ubicacion_estado)
  where ubicacion_estado <> 'validada';

-- -------------------------------------------------------------------------------------
-- Áreas de gestión (Refrigeración, Gas, Electricidad…): clasifican equipos, formularios y tareas.
-- -------------------------------------------------------------------------------------
create table public.areas_gestion (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 60),
  color           text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create unique index areas_gestion_nombre_uq on public.areas_gestion (empresa_id, lower(nombre));

-- -------------------------------------------------------------------------------------
-- Equipos
-- -------------------------------------------------------------------------------------
create type public.estado_equipo as enum ('operativo', 'con_falla', 'fuera_de_servicio', 'de_baja');

create table public.equipos (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id),
  local_id          uuid not null references public.locales (id),
  area_gestion_id   uuid references public.areas_gestion (id),
  codigo            text not null check (length(codigo) between 1 and 30),
  nombre            text not null check (length(trim(nombre)) between 1 and 120),
  tipo              text check (tipo is null or length(tipo) <= 60),
  marca             text check (marca is null or length(marca) <= 60),
  modelo            text check (modelo is null or length(modelo) <= 60),
  nro_serie         text check (nro_serie is null or length(nro_serie) <= 80),
  -- Identificador del QR pegado en el equipo: aleatorio, no adivinable y no editable.
  codigo_qr         text not null unique,
  fecha_instalacion date,
  garantia_hasta    date,
  ubicacion_interna text check (ubicacion_interna is null or length(ubicacion_interna) <= 120),
  estado            public.estado_equipo not null default 'operativo',
  notas             text check (notas is null or length(notas) <= 2000),
  activo            boolean not null default true,
  version           integer not null default 1,
  creado_en         timestamptz not null default now(),
  creado_por        uuid,
  actualizado_en    timestamptz not null default now(),
  actualizado_por   uuid,
  unique (empresa_id, codigo),
  check (garantia_hasta is null or fecha_instalacion is null or garantia_hasta >= fecha_instalacion)
);
create index equipos_local_idx on public.equipos (empresa_id, local_id);
create index equipos_nombre_idx on public.equipos (empresa_id, lower(nombre));
create index equipos_area_idx on public.equipos (area_gestion_id) where area_gestion_id is not null;

-- Traslados de equipos entre locales (inmutable: es historial).
create table public.equipo_traslados (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id),
  equipo_id         uuid not null references public.equipos (id),
  local_origen_id   uuid not null references public.locales (id),
  local_destino_id  uuid not null references public.locales (id),
  motivo            text check (motivo is null or length(motivo) <= 250),
  creado_en         timestamptz not null default now(),
  creado_por        uuid
);
create index equipo_traslados_equipo_idx on public.equipo_traslados (equipo_id, creado_en desc);

-- Reglas de equipos:
-- · Código correlativo por empresa (EQ-000001) si no se indica; QR aleatorio siempre generado acá.
-- · El local y el área deben ser de la misma empresa. La empresa no cambia nunca.
-- · Cambiar de local es un traslado: exige `equipos.trasladar` y deja registro en equipo_traslados.
create or replace function privado.validar_equipo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Un equipo no puede cambiar de empresa.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del equipo.' using errcode = '23514', hint = 'local_otra_empresa';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'El área no pertenece a la empresa del equipo.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;

  if tg_op = 'INSERT' then
    new.codigo_qr := replace(gen_random_uuid()::text, '-', '');
    if new.codigo is null or trim(new.codigo) = '' then
      new.codigo := 'EQ-' || lpad(privado.siguiente_numero(new.empresa_id, 'equipo')::text, 6, '0');
    end if;
  else
    new.codigo_qr := old.codigo_qr;
    if new.local_id is distinct from old.local_id then
      if not privado.tiene_permiso('equipos.trasladar', new.empresa_id) then
        raise exception 'No tenés permiso para trasladar equipos entre locales.' using errcode = '42501';
      end if;
      insert into public.equipo_traslados (empresa_id, equipo_id, local_origen_id, local_destino_id, motivo, creado_por)
      values (new.empresa_id, new.id, old.local_id, new.local_id,
              nullif(current_setting('app.motivo_traslado', true), ''), auth.uid());
      perform privado.emitir_evento('equipo.trasladado', 'equipos', new.id, new.empresa_id,
        jsonb_build_object('desde', old.local_id, 'hacia', new.local_id));
    end if;
  end if;
  return new;
end;
$$;

-- Traslado con motivo, en una sola operación (con bloqueo optimista).
create or replace function public.trasladar_equipo(p_equipo uuid, p_local_destino uuid, p_motivo text, p_version integer)
returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_version integer;
begin
  perform set_config('app.motivo_traslado', coalesce(left(p_motivo, 250), ''), true);
  update public.equipos set local_id = p_local_destino, version = p_version
  where id = p_equipo
  returning version into v_version;
  perform set_config('app.motivo_traslado', '', true);
  if v_version is null then
    raise exception 'No se encontró el equipo o no tenés permiso para editarlo.' using errcode = '42501';
  end if;
  return v_version;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.areas_gestion for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.equipos       for each row execute function privado.antes_de_guardar();
create trigger validar          before insert or update on public.equipos       for each row execute function privado.validar_equipo();

create trigger auditar after insert or update or delete on public.areas_gestion    for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.equipos          for each row execute function privado.auditar();
create trigger auditar after insert                     on public.equipo_traslados for each row execute function privado.auditar();

create trigger inmutable before update or delete on public.equipo_traslados for each row execute function privado.impedir_cambios();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.areas_gestion    enable row level security;
alter table public.equipos          enable row level security;
alter table public.equipo_traslados enable row level security;

-- Áreas: las ve cualquier miembro de la empresa; las administra quien tiene configuracion.administrar.
create policy areas_ver on public.areas_gestion for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy areas_crear on public.areas_gestion for insert to authenticated
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));
create policy areas_editar on public.areas_gestion for update to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id))
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));

-- Equipos: alcance por local (un encargado ve solo los equipos de sus locales).
create policy equipos_ver on public.equipos for select to authenticated
  using (privado.tiene_permiso('equipos.ver', empresa_id, local_id));
create policy equipos_crear on public.equipos for insert to authenticated
  with check (privado.tiene_permiso('equipos.crear', empresa_id, local_id));
create policy equipos_editar on public.equipos for update to authenticated
  using (privado.tiene_permiso('equipos.editar', empresa_id, local_id))
  with check (privado.tiene_permiso('equipos.editar', empresa_id, local_id)
              or privado.tiene_permiso('equipos.trasladar', empresa_id));

create policy traslados_ver on public.equipo_traslados for select to authenticated
  using (privado.tiene_permiso('equipos.ver', empresa_id, local_origen_id)
      or privado.tiene_permiso('equipos.ver', empresa_id, local_destino_id));

-- Privilegios: sin borrar (bajas lógicas); traslados solo por trigger; QR y empresa no editables.
revoke all on public.areas_gestion, public.equipos, public.equipo_traslados from anon;
revoke delete, truncate on public.areas_gestion, public.equipos from authenticated;
revoke insert, update, delete, truncate on public.equipo_traslados from authenticated;
revoke update on public.equipos from authenticated;
grant update (local_id, area_gestion_id, codigo, nombre, tipo, marca, modelo, nro_serie, fecha_instalacion,
              garantia_hasta, ubicacion_interna, estado, notas, activo, version) on public.equipos to authenticated;

revoke all on function public.trasladar_equipo(uuid, uuid, text, integer) from public, anon;
grant execute on function public.trasladar_equipo(uuid, uuid, text, integer) to authenticated;
