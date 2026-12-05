-- =====================================================================================
-- Sitios de la gestión, seguimiento GPS, notificaciones y entregas a técnicos (ADR 027).
-- · sitios: oficinas, talleres, depósitos y pañoles de la gestión de mantenimiento, cada uno con su ubicación y
--   radio. Pueden estar en lugares distintos o varios en el mismo lugar (un sitio tiene uno o más tipos).
-- · config_seguimiento: por empresa, si se sigue a los técnicos, cada cuánto y en qué horario (solo horario laboral).
-- · ubicaciones_tecnico (evidencia inmutable): posiciones que manda la app. Solo con public.registrar_ubicacion().
-- · notificaciones: bandeja de cada persona (la app las recibe por push cuando exista el envío).
-- · entregas_programadas (+ items): herramientas, insumos, EPP o ropa para entregar a un técnico en un sitio.
--   Cuando el técnico llega al sitio, se avisa al técnico y a quien la cargó.
-- · entrega_recepciones (evidencia inmutable): la firma del técnico al recibir.
-- =====================================================================================

create type public.tipo_sitio as enum ('oficina', 'taller', 'deposito', 'panol', 'otro');
create type public.motivo_posicion as enum ('seguimiento', 'consulta', 'accion');
create type public.estado_entrega_programada as enum ('pendiente', 'entregada', 'cancelada');

-- Distancia en metros entre dos puntos (semiverseno). Igual que distanciaMetros() de packages/shared.
create or replace function privado.distancia_m(p_lat1 numeric, p_lng1 numeric, p_lat2 numeric, p_lng2 numeric)
returns double precision
language sql immutable
set search_path = ''
as $$
  select 2 * 6371008.8 * asin(least(1, sqrt(
    power(sin(radians((p_lat2 - p_lat1)::double precision) / 2), 2)
    + cos(radians(p_lat1::double precision)) * cos(radians(p_lat2::double precision))
      * power(sin(radians((p_lng2 - p_lng1)::double precision) / 2), 2))));
$$;

-- -------------------------------------------------------------------------------------
-- Sitios
-- -------------------------------------------------------------------------------------

create table public.sitios (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 80),
  tipos           public.tipo_sitio[] not null check (cardinality(tipos) between 1 and 5),
  direccion       text check (direccion is null or length(direccion) <= 200),
  lat             numeric(9, 6) not null check (lat between -90 and 90),
  lng             numeric(9, 6) not null check (lng between -180 and 180),
  radio_m         integer not null default 100 check (radio_m between 20 and 2000),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, nombre)
);

create or replace function privado.validar_sitio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un sitio no se puede cambiar.' using errcode = '42501';
  end if;
  -- Sin tipos repetidos y siempre en el mismo orden.
  new.tipos := array(select distinct t from unnest(new.tipos) as t order by t);
  return new;
end;
$$;

-- Un depósito puede estar en un sitio (pañol central en el taller, por ejemplo).
alter table public.depositos add column sitio_id uuid references public.sitios (id);

create or replace function privado.validar_deposito()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un depósito no se puede cambiar.' using errcode = '42501';
  end if;
  if new.tecnico_id is not null and not exists (
       select 1 from public.membresias m where m.usuario_id = new.tecnico_id and m.empresa_id = new.empresa_id) then
    raise exception 'El técnico no es de la empresa.' using errcode = '23514';
  end if;
  if new.sitio_id is not null and not exists (
       select 1 from public.sitios s where s.id = new.sitio_id and s.empresa_id = new.empresa_id) then
    raise exception 'El sitio no es de la empresa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Configuración del seguimiento
-- -------------------------------------------------------------------------------------

create table public.config_seguimiento (
  empresa_id      uuid primary key references public.empresas (id),
  activo          boolean not null default false,
  intervalo_seg   integer not null default 120 check (intervalo_seg between 30 and 3600),
  distancia_m     integer not null default 100 check (distancia_m between 10 and 1000),
  dias            smallint[] not null default '{1,2,3,4,5}'
                  check (cardinality(dias) between 1 and 7 and dias <@ '{1,2,3,4,5,6,7}'::smallint[]),
  hora_desde      time not null default '08:00',
  hora_hasta      time not null default '18:00',
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);

-- ¿Se puede seguir en ese momento? Igual que enHorarioSeguimiento() de packages/shared.
create or replace function privado.en_horario_seguimiento(p_empresa uuid, p_momento timestamptz)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  c         public.config_seguimiento;
  v_local   timestamp := p_momento at time zone 'America/Argentina/Buenos_Aires';
  v_dia     smallint := extract(isodow from v_local)::smallint;
  v_hora    time := v_local::time;
  v_anterior smallint;
begin
  select * into c from public.config_seguimiento where empresa_id = p_empresa;
  if not found or not c.activo then
    return false;
  end if;
  if c.hora_desde = c.hora_hasta then
    return v_dia = any (c.dias);
  elsif c.hora_desde < c.hora_hasta then
    return v_dia = any (c.dias) and v_hora >= c.hora_desde and v_hora < c.hora_hasta;
  elsif v_hora >= c.hora_desde then
    return v_dia = any (c.dias);
  end if;
  v_anterior := case when v_dia = 1 then 7 else v_dia - 1 end;
  return v_hora < c.hora_hasta and v_anterior = any (c.dias);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Ubicaciones (evidencia inmutable)
-- -------------------------------------------------------------------------------------

create table public.ubicaciones_tecnico (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id),
  usuario_id     uuid not null references public.usuarios (id),
  lat            numeric(9, 6) not null check (lat between -90 and 90),
  lng            numeric(9, 6) not null check (lng between -180 and 180),
  precision_m    numeric(7, 1) check (precision_m is null or precision_m between 0 and 100000),
  velocidad_mps  numeric(6, 2) check (velocidad_mps is null or velocidad_mps between 0 and 200),
  bateria        smallint check (bateria is null or bateria between 0 and 100),
  -- Android avisa cuando la ubicación es simulada: se guarda, pero no sirve para avisos.
  simulada       boolean not null default false,
  origen         public.motivo_posicion not null,
  registrada_en  timestamptz not null,
  recibida_en    timestamptz not null default now(),
  sin_conexion   boolean not null default false
);
create index ubicaciones_tecnico_idx on public.ubicaciones_tecnico (empresa_id, usuario_id, registrada_en desc);
create index ubicaciones_fecha_idx on public.ubicaciones_tecnico (empresa_id, registrada_en desc);

-- -------------------------------------------------------------------------------------
-- Notificaciones
-- -------------------------------------------------------------------------------------

create table public.notificaciones (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  tipo            text not null check (tipo ~ '^[a-z_]+\.[a-z_]+$'),
  titulo          text not null check (length(titulo) between 1 and 80),
  cuerpo          text check (cuerpo is null or length(cuerpo) <= 300),
  enlace          text check (enlace is null or enlace ~ '^/[A-Za-z0-9/_?=&%.-]*$'),
  entidad         text,
  entidad_id      uuid,
  leida_en        timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create index notificaciones_usuario_idx on public.notificaciones (usuario_id, empresa_id, creado_en desc);

create or replace function privado.notificar(
  p_empresa uuid, p_usuario uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text,
  p_entidad text default null, p_entidad_id uuid default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo, cuerpo, enlace, entidad, entidad_id)
  values (p_empresa, p_usuario, p_tipo, left(p_titulo, 80), left(p_cuerpo, 300), p_enlace, p_entidad, p_entidad_id);
  -- El envío push lo hace un proceso aparte leyendo los eventos (bandeja de salida).
  perform privado.emitir_evento('notificacion.creada', 'notificaciones', null, p_empresa,
    jsonb_build_object('usuario_id', p_usuario, 'tipo', p_tipo, 'titulo', left(p_titulo, 80)));
end;
$$;

-- Solo se puede marcar como leída (o no leída): el resto no cambia.
create or replace function privado.validar_notificacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.empresa_id, new.usuario_id, new.tipo, new.titulo, new.cuerpo, new.enlace, new.entidad, new.entidad_id)
     is distinct from (old.empresa_id, old.usuario_id, old.tipo, old.titulo, old.cuerpo, old.enlace, old.entidad, old.entidad_id) then
    raise exception 'Una notificación no se puede modificar.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Entregas programadas a técnicos
-- -------------------------------------------------------------------------------------

create table public.entregas_programadas (
  id                 uuid primary key default gen_random_uuid(),
  empresa_id         uuid not null references public.empresas (id),
  numero             bigint not null,
  tecnico_id         uuid not null references public.usuarios (id),
  sitio_id           uuid not null references public.sitios (id),
  nota               text check (nota is null or length(nota) <= 500),
  estado             public.estado_entrega_programada not null default 'pendiente',
  avisado_cerca_en   timestamptz,
  entregada_en       timestamptz,
  motivo_cancelacion text check (motivo_cancelacion is null or length(motivo_cancelacion) <= 300),
  version            integer not null default 1,
  creado_en          timestamptz not null default now(),
  creado_por         uuid,
  actualizado_en     timestamptz not null default now(),
  actualizado_por    uuid,
  unique (empresa_id, numero)
);
create index entregas_prog_tecnico_idx on public.entregas_programadas (empresa_id, tecnico_id, estado);

create table public.entregas_programadas_items (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  entrega_id  uuid not null references public.entregas_programadas (id) on delete cascade,
  orden       smallint not null default 0,
  articulo_id uuid references public.articulos (id),
  descripcion text check (descripcion is null or length(trim(descripcion)) between 1 and 120),
  categoria   public.categoria_articulo not null default 'otro',
  cantidad    numeric(12, 2) not null check (cantidad > 0 and cantidad <= 9999999),
  creado_en   timestamptz not null default now(),
  creado_por  uuid default auth.uid(),
  check (articulo_id is not null or descripcion is not null)
);
create index entregas_prog_items_idx on public.entregas_programadas_items (entrega_id, orden);

create table public.entrega_recepciones (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id),
  entrega_id     uuid not null unique references public.entregas_programadas (id),
  tecnico_id     uuid not null references public.usuarios (id),
  nombre_recibe  text not null check (length(trim(nombre_recibe)) between 2 and 120),
  firma          jsonb,
  firma_escrita  boolean not null default false,
  items          jsonb not null,
  entregado_por  uuid not null references public.usuarios (id),
  hora_servidor  timestamptz not null default now(),
  hash_contenido text not null check (hash_contenido ~ '^[0-9a-f]{64}$'),
  check (firma_escrita or firma is not null)
);

-- Lo que cambia por esta vía son los datos de una entrega pendiente; el estado solo con las funciones.
create or replace function privado.validar_entrega_programada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.empresa_id is distinct from old.empresa_id or new.numero is distinct from old.numero then
      raise exception 'La empresa o el número de una entrega no se pueden cambiar.' using errcode = '42501';
    end if;
    if old.estado <> 'pendiente' then
      raise exception 'La entrega ya está cerrada.' using errcode = '22023';
    end if;
  end if;
  if not exists (select 1 from public.membresias m where m.usuario_id = new.tecnico_id and m.empresa_id = new.empresa_id and m.activo) then
    raise exception 'El técnico no es de la empresa.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.sitios s where s.id = new.sitio_id and s.empresa_id = new.empresa_id and s.activo) then
    raise exception 'Elegí un sitio activo de la empresa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Resumen de los ítems ("2 u Guantes de nitrilo, 1 Pinza") para avisos y para la constancia firmada.
create or replace function privado.items_entrega(p_entrega uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'articulo_id', i.articulo_id, 'descripcion', coalesce(a.nombre, i.descripcion),
           'codigo', a.codigo, 'categoria', coalesce(a.categoria, i.categoria), 'cantidad', i.cantidad,
           'unidad', coalesce(a.unidad, 'u')) order by i.orden), '[]'::jsonb)
  from public.entregas_programadas_items i
  left join public.articulos a on a.id = i.articulo_id
  where i.entrega_id = p_entrega;
$$;

/*
 * Crea (p_id null) o modifica una entrega pendiente con sus ítems, todo junto.
 * p_items: [{ "articulo_id": uuid | null, "descripcion": text | null, "categoria": text, "cantidad": number }]
 * Al crearla, avisa al técnico.
 */
create or replace function public.guardar_entrega_programada(
  p_empresa uuid, p_id uuid, p_tecnico uuid, p_sitio uuid, p_nota text, p_items jsonb, p_version integer default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id     uuid := p_id;
  v_item   jsonb;
  v_orden  smallint := 0;
  v_sitio  text;
  v_numero bigint;
begin
  if not privado.tiene_permiso('entregas.registrar', p_empresa) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Cargá entre 1 y 50 cosas para entregar.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.membresias m join public.rol_permisos rp on rp.rol_id = m.rol_id
                 where m.usuario_id = p_tecnico and m.empresa_id = p_empresa and m.activo
                   and rp.permiso_codigo = 'ordenes.ejecutar') then
    raise exception 'Elegí un técnico de la empresa.' using errcode = '22023';
  end if;

  if v_id is null then
    v_numero := privado.siguiente_numero(p_empresa, 'entrega');
    insert into public.entregas_programadas (empresa_id, numero, tecnico_id, sitio_id, nota)
    values (p_empresa, v_numero, p_tecnico, p_sitio, nullif(trim(coalesce(p_nota, '')), ''))
    returning id into v_id;
  else
    update public.entregas_programadas
       set tecnico_id = p_tecnico, sitio_id = p_sitio, nota = nullif(trim(coalesce(p_nota, '')), ''), version = p_version
     where id = v_id and empresa_id = p_empresa;
    if not found then
      raise exception 'La entrega no existe.' using errcode = '22023';
    end if;
    delete from public.entregas_programadas_items where entrega_id = v_id;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item ->> 'articulo_id') is not null and not exists (
         select 1 from public.articulos a where a.id = (v_item ->> 'articulo_id')::uuid and a.empresa_id = p_empresa and a.activo) then
      raise exception 'Elegí artículos activos de la empresa.' using errcode = '22023';
    end if;
    if (v_item ->> 'articulo_id') is null and nullif(trim(coalesce(v_item ->> 'descripcion', '')), '') is null then
      raise exception 'Cada renglón lleva un artículo o una descripción.' using errcode = '22023';
    end if;
    if (v_item ->> 'cantidad') is null or (v_item ->> 'cantidad')::numeric <= 0 then
      raise exception 'La cantidad tiene que ser mayor que cero.' using errcode = '22023';
    end if;
    insert into public.entregas_programadas_items (empresa_id, entrega_id, orden, articulo_id, descripcion, categoria, cantidad)
    values (p_empresa, v_id, v_orden, (v_item ->> 'articulo_id')::uuid,
            case when (v_item ->> 'articulo_id') is null then trim(v_item ->> 'descripcion') end,
            coalesce((v_item ->> 'categoria')::public.categoria_articulo, 'otro'),
            round((v_item ->> 'cantidad')::numeric, 2));
    v_orden := v_orden + 1;
  end loop;

  if p_id is null then
    select nombre into v_sitio from public.sitios where id = p_sitio;
    perform privado.notificar(p_empresa, p_tecnico, 'entrega.asignada',
      'Tenés cosas para retirar',
      format('Entrega %s en %s: %s.', v_numero, v_sitio, privado.resumen_items(privado.items_entrega(v_id))),
      '/admin/entregas/' || v_id, 'entregas_programadas', v_id);
    perform privado.emitir_evento('entrega.programada', 'entregas_programadas', v_id, p_empresa,
      jsonb_build_object('tecnico_id', p_tecnico, 'sitio_id', p_sitio));
  end if;
  return v_id;
end;
$$;

-- "2 u Guantes de nitrilo, 1 u Pinza" (máximo 3 renglones y "y N más").
create or replace function privado.resumen_items(p_items jsonb)
returns text
language sql immutable
set search_path = ''
as $$
  select string_agg(trim(to_char((i ->> 'cantidad')::numeric, 'FM9999999990.##')) || ' ' || (i ->> 'unidad') || ' ' || (i ->> 'descripcion'), ', ')
         || case when jsonb_array_length(p_items) > 3 then format(' y %s más', jsonb_array_length(p_items) - 3) else '' end
  from (select value as i from jsonb_array_elements(p_items) limit 3) x;
$$;

-- El técnico firma al recibir (en el celular o en la pantalla del pañol). Cierra la entrega.
create or replace function public.entregar_programada(
  p_entrega uuid, p_nombre text, p_firma jsonb, p_firma_escrita boolean default false)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  e       public.entregas_programadas;
  v_id    uuid := gen_random_uuid();
  v_items jsonb;
  v_nombre text := trim(coalesce(p_nombre, ''));
begin
  select * into e from public.entregas_programadas where id = p_entrega for update;
  if not found or not privado.tiene_permiso('entregas.registrar', e.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if e.estado <> 'pendiente' then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if length(v_nombre) < 2 then
    raise exception 'Escribí el nombre de quien recibe.' using errcode = '22023';
  end if;
  if not coalesce(p_firma_escrita, false) and not privado.firma_valida(p_firma) then
    raise exception 'Falta la firma de quien recibe.' using errcode = '22023';
  end if;
  v_items := privado.items_entrega(e.id);
  insert into public.entrega_recepciones (id, empresa_id, entrega_id, tecnico_id, nombre_recibe, firma, firma_escrita,
    items, entregado_por, hash_contenido)
  values (v_id, e.empresa_id, e.id, e.tecnico_id, v_nombre,
    case when coalesce(p_firma_escrita, false) then null else p_firma end, coalesce(p_firma_escrita, false),
    v_items, auth.uid(),
    encode(sha256(convert_to(concat_ws('|', v_id, e.id, e.tecnico_id, v_nombre, p_firma::text, p_firma_escrita, v_items::text, auth.uid()), 'UTF8')), 'hex'));
  update public.entregas_programadas set estado = 'entregada', entregada_en = now(), version = e.version where id = e.id;
  perform privado.emitir_evento('entrega.recibida', 'entregas_programadas', e.id, e.empresa_id,
    jsonb_build_object('tecnico_id', e.tecnico_id, 'recepcion_id', v_id));
  return v_id;
end;
$$;

create or replace function public.cancelar_entrega_programada(p_entrega uuid, p_motivo text, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  e public.entregas_programadas;
begin
  select * into e from public.entregas_programadas where id = p_entrega;
  if not found or not privado.tiene_permiso('entregas.registrar', e.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_motivo, '')), '') is null then
    raise exception 'Contá el motivo.' using errcode = '22023';
  end if;
  update public.entregas_programadas
     set estado = 'cancelada', motivo_cancelacion = left(trim(p_motivo), 300), version = p_version
   where id = e.id;
  perform privado.notificar(e.empresa_id, e.tecnico_id, 'entrega.cancelada', 'Se canceló una entrega',
    format('Entrega %s: %s', e.numero, left(trim(p_motivo), 200)), '/admin/entregas/' || e.id, 'entregas_programadas', e.id);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Registrar ubicación (lo llama la app del técnico) y avisos de cercanía
-- -------------------------------------------------------------------------------------

/*
 * Guarda una posición del usuario actual. Devuelve { guardada, motivo?, avisos }.
 * · seguimiento: solo si la empresa lo tiene activo y es horario de seguimiento; si no, no se guarda nada.
 * · consulta (a pedido del panel) y accion (empezar una OT, firmar...): se guardan siempre.
 * · Si la posición es buena (no simulada, precisión ≤ 100 m) y el técnico está dentro del radio de un sitio donde
 *   tiene una entrega pendiente, avisa al técnico y a quien la cargó (como mucho cada 4 horas por entrega).
 */
create or replace function public.registrar_ubicacion(
  p_empresa       uuid,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_origen        text default 'seguimiento',
  p_simulada      boolean default false,
  p_velocidad     numeric default null,
  p_bateria       smallint default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_avisos  integer := 0;
  v_nombre  text;
  r         record;
begin
  if v_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = v_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No sos parte de la empresa.' using errcode = '42501';
  end if;
  if p_origen not in ('seguimiento', 'consulta', 'accion') then
    raise exception 'Origen de ubicación desconocido.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'La posición no es válida.' using errcode = '22023';
  end if;
  if v_momento < now() - interval '7 days' then
    raise exception 'La posición es muy vieja.' using errcode = '22023';
  end if;
  if p_origen = 'seguimiento' then
    if not privado.en_horario_seguimiento(p_empresa, v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'fuera_de_horario', 'avisos', 0);
    end if;
    if exists (select 1 from public.ubicaciones_tecnico u
               where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
                 and u.registrada_en > v_momento - interval '20 seconds' and u.registrada_en <= v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'muy_seguido', 'avisos', 0);
    end if;
  end if;

  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, velocidad_mps, bateria,
    simulada, origen, registrada_en, sin_conexion)
  values (p_empresa, v_usuario, round(p_lat, 6), round(p_lng, 6), p_precision, p_velocidad, p_bateria,
    coalesce(p_simulada, false), p_origen::public.motivo_posicion, v_momento, v_momento < now() - interval '2 minutes');

  if coalesce(p_simulada, false) or p_precision is null or p_precision > 100 or v_momento < now() - interval '15 minutes' then
    return jsonb_build_object('guardada', true, 'avisos', 0);
  end if;

  select nombre into v_nombre from public.usuarios where id = v_usuario;
  for r in
    select e.id, e.numero, e.creado_por, e.version, s.nombre as sitio, privado.items_entrega(e.id) as items
    from public.entregas_programadas e
    join public.sitios s on s.id = e.sitio_id and s.activo
    where e.empresa_id = p_empresa and e.tecnico_id = v_usuario and e.estado = 'pendiente'
      and (e.avisado_cerca_en is null or e.avisado_cerca_en < now() - interval '4 hours')
      and privado.distancia_m(p_lat, p_lng, s.lat, s.lng) <= s.radio_m
    for update of e
  loop
    perform privado.notificar(p_empresa, v_usuario, 'entrega.cerca',
      format('Estás en %s: retirá tu entrega', r.sitio),
      format('Entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
      '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    if r.creado_por is not null and r.creado_por <> v_usuario then
      perform privado.notificar(p_empresa, r.creado_por, 'entrega.cerca',
        format('%s está en %s', v_nombre, r.sitio),
        format('No te olvides de darle la entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
        '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    end if;
    update public.entregas_programadas set avisado_cerca_en = now(), version = r.version where id = r.id;
    v_avisos := v_avisos + 1;
  end loop;
  return jsonb_build_object('guardada', true, 'avisos', v_avisos);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers, RLS y permisos
-- -------------------------------------------------------------------------------------

create trigger antes_de_guardar before insert or update on public.sitios for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.sitios for each row execute function privado.validar_sitio();
create trigger auditar after insert or update or delete on public.sitios for each row execute function privado.auditar();

create trigger antes_de_guardar before insert or update on public.config_seguimiento for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.config_seguimiento for each row execute function privado.auditar();

create trigger inmutable before update or delete on public.ubicaciones_tecnico for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.ubicaciones_tecnico for each row execute function privado.auditar();

create trigger antes_de_guardar before insert or update on public.notificaciones for each row execute function privado.antes_de_guardar();
create trigger validar before update on public.notificaciones for each row execute function privado.validar_notificacion();
create trigger auditar after insert or update or delete on public.notificaciones for each row execute function privado.auditar();

create trigger antes_de_guardar before insert or update on public.entregas_programadas for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.entregas_programadas for each row execute function privado.validar_entrega_programada();
create trigger auditar after insert or update or delete on public.entregas_programadas for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.entregas_programadas_items for each row execute function privado.auditar();

create trigger inmutable before update or delete on public.entrega_recepciones for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.entrega_recepciones for each row execute function privado.auditar();

alter table public.sitios enable row level security;
alter table public.config_seguimiento enable row level security;
alter table public.ubicaciones_tecnico enable row level security;
alter table public.notificaciones enable row level security;
alter table public.entregas_programadas enable row level security;
alter table public.entregas_programadas_items enable row level security;
alter table public.entrega_recepciones enable row level security;

-- Sitios: los ve quien administra, sigue técnicos, maneja stock o recibe entregas (el técnico, para saber dónde ir).
create policy sitios_ver on public.sitios for select to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id)
      or privado.tiene_permiso('tecnicos.consultar_ubicacion', empresa_id)
      or privado.tiene_permiso('stock.ver', empresa_id)
      or privado.tiene_permiso('entregas.ver', empresa_id, null, auth.uid()));
create policy sitios_crear on public.sitios for insert to authenticated
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));
create policy sitios_editar on public.sitios for update to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id))
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));

-- Configuración: la lee la app de cada técnico (para saber cada cuánto mandar) y quien sigue o administra.
create policy config_seguimiento_ver on public.config_seguimiento for select to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id)
      or privado.tiene_permiso('tecnicos.consultar_ubicacion', empresa_id)
      or privado.tiene_permiso('ordenes.ejecutar', empresa_id, null, auth.uid()));
create policy config_seguimiento_crear on public.config_seguimiento for insert to authenticated
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));
create policy config_seguimiento_editar on public.config_seguimiento for update to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id))
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));

-- Ubicaciones: las ve quien puede consultar ubicaciones, y cada uno las suyas.
create policy ubicaciones_ver on public.ubicaciones_tecnico for select to authenticated
  using (privado.tiene_permiso('tecnicos.consultar_ubicacion', empresa_id)
      or (usuario_id = auth.uid() and privado.es_miembro(empresa_id)));

-- Notificaciones: bandeja personal (cada uno ve y marca las suyas, solo de empresas donde está).
create policy notificaciones_ver on public.notificaciones for select to authenticated
  using (usuario_id = auth.uid() and privado.es_miembro(empresa_id));
create policy notificaciones_leer on public.notificaciones for update to authenticated
  using (usuario_id = auth.uid() and privado.es_miembro(empresa_id))
  with check (usuario_id = auth.uid() and privado.es_miembro(empresa_id));

-- Entregas: quien registra ve todas; con alcance propio, el técnico ve las suyas.
create policy entregas_prog_ver on public.entregas_programadas for select to authenticated
  using (privado.tiene_permiso('entregas.ver', empresa_id, null, tecnico_id)
      or privado.tiene_permiso('entregas.registrar', empresa_id));
create policy entregas_prog_items_ver on public.entregas_programadas_items for select to authenticated
  using (exists (select 1 from public.entregas_programadas e where e.id = entrega_id));
create policy entrega_recepciones_ver on public.entrega_recepciones for select to authenticated
  using (privado.tiene_permiso('entregas.ver', empresa_id, null, tecnico_id)
      or privado.tiene_permiso('entregas.registrar', empresa_id));

revoke all on public.sitios, public.config_seguimiento, public.ubicaciones_tecnico, public.notificaciones,
  public.entregas_programadas, public.entregas_programadas_items, public.entrega_recepciones from anon, authenticated;
grant select on public.sitios, public.config_seguimiento, public.ubicaciones_tecnico, public.notificaciones,
  public.entregas_programadas, public.entregas_programadas_items, public.entrega_recepciones to authenticated;
grant insert (empresa_id, nombre, tipos, direccion, lat, lng, radio_m, activo) on public.sitios to authenticated;
grant update (nombre, tipos, direccion, lat, lng, radio_m, activo, version) on public.sitios to authenticated;
grant insert (empresa_id, activo, intervalo_seg, distancia_m, dias, hora_desde, hora_hasta) on public.config_seguimiento to authenticated;
grant update (activo, intervalo_seg, distancia_m, dias, hora_desde, hora_hasta, version) on public.config_seguimiento to authenticated;
grant update (leida_en, version) on public.notificaciones to authenticated;
grant insert (sitio_id) on public.depositos to authenticated;
grant update (sitio_id) on public.depositos to authenticated;

revoke all on function public.registrar_ubicacion(uuid, numeric, numeric, numeric, timestamptz, text, boolean, numeric, smallint) from public, anon;
grant execute on function public.registrar_ubicacion(uuid, numeric, numeric, numeric, timestamptz, text, boolean, numeric, smallint) to authenticated;
revoke all on function public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer) from public, anon;
grant execute on function public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer) to authenticated;
revoke all on function public.entregar_programada(uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.entregar_programada(uuid, text, jsonb, boolean) to authenticated;
revoke all on function public.cancelar_entrega_programada(uuid, text, integer) from public, anon;
grant execute on function public.cancelar_entrega_programada(uuid, text, integer) to authenticated;
revoke all on function privado.notificar(uuid, uuid, text, text, text, text, text, uuid) from public;
revoke all on function privado.en_horario_seguimiento(uuid, timestamptz) from public;
revoke all on function privado.items_entrega(uuid) from public;
revoke all on function privado.validar_entrega_programada() from public;

-- El Coordinador de las plantillas también programa entregas.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, 'empresa'::public.alcance_permiso
from (values ('entregas.ver'), ('entregas.registrar')) as v (permiso)
join public.roles r on r.es_plantilla and r.nombre = 'Coordinador'
on conflict do nothing;
