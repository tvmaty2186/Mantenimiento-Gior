-- =====================================================================================
-- Copias de seguridad en el Google Drive del dueño (ADR 178).
-- · La Edge Function `copia-seguridad` arma la copia, la cifra y la entrega; la retira cada madrugada un programa de
--   Google (Apps Script) que corre en la cuenta del dueño. Acá queda quién la puede pedir y qué copias llegaron.
-- · Son datos del sistema entero, no de una empresa: van en `privado`, sin acceso desde la API.
-- · Si pasan 36 horas sin una copia guardada, avisa a quien administra la configuración.
-- =====================================================================================

create table privado.copias_config (
  unica        boolean primary key default true check (unica),
  codigo_hash  text,
  codigo_vence timestamptz,
  clave_hash   text,
  vinculada_en timestamptz
);
insert into privado.copias_config default values;

create table privado.copias_seguridad (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('base', 'archivos')),
  creada_en     timestamptz not null default now(),
  bytes         bigint not null check (bytes > 0),
  cantidad      bigint not null,
  sha256        text not null,
  -- Archivos: hasta cuál llegó esta copia. La próxima sigue desde la última confirmada.
  hasta_fecha   timestamptz,
  hasta_id      uuid,
  confirmada_en timestamptz
);
create index copias_seguridad_tipo_idx on privado.copias_seguridad (tipo, confirmada_en desc) where confirmada_en is not null;

alter table privado.copias_config enable row level security;
alter table privado.copias_seguridad enable row level security;
revoke all on privado.copias_config, privado.copias_seguridad from public, anon, authenticated;

create or replace function privado.copia_hash(p text)
returns text language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex'); $$;

-- Un código de un solo uso, que vence, deja conectado el programa de Google con su propia clave.
create or replace function privado.copia_vincular(p_codigo text, p_clave text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if length(coalesce(p_clave, '')) < 40 then return false; end if;
  update privado.copias_config
  set clave_hash = privado.copia_hash(p_clave), vinculada_en = clock_timestamp(), codigo_hash = null, codigo_vence = null
  where codigo_hash = privado.copia_hash(p_codigo) and codigo_vence > now();
  return found;
end;
$$;

create or replace function privado.copia_autorizada(p_clave text)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from privado.copias_config where clave_hash = privado.copia_hash(p_clave)); $$;

-- Desde qué archivo sigue: el último que llegó a Drive desde que se conectó (al conectar de nuevo, se copia todo otra vez).
create or replace function privado.copia_desde()
returns table (fecha timestamptz, id uuid)
language sql stable security definer set search_path = ''
as $$
  select c.hasta_fecha, c.hasta_id
  from privado.copias_seguridad c, privado.copias_config g
  where c.tipo = 'archivos' and c.confirmada_en is not null and c.creada_en >= g.vinculada_en
  order by c.hasta_fecha desc, c.hasta_id desc limit 1;
$$;

create or replace function privado.copia_anotar(
  p_tipo text, p_bytes bigint, p_cantidad bigint, p_sha256 text, p_hasta_fecha timestamptz default null, p_hasta_id uuid default null)
returns uuid language sql security definer set search_path = ''
as $$
  insert into privado.copias_seguridad (tipo, bytes, cantidad, sha256, hasta_fecha, hasta_id, creada_en)
  values (p_tipo, p_bytes, p_cantidad, p_sha256, p_hasta_fecha, p_hasta_id, clock_timestamp()) returning id;
$$;

-- Google avisa que la guardó, con el tamaño que quedó en Drive: solo vale si está entera.
create or replace function privado.copia_confirmar(p_id uuid, p_bytes bigint)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update privado.copias_seguridad set confirmada_en = clock_timestamp() where id = p_id and bytes = p_bytes and confirmada_en is null;
  return found;
end;
$$;

create or replace function privado.revisar_copias(p_ahora timestamptz default now())
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_vinculada timestamptz;
  v_ultima    timestamptz;
  v_empresa   uuid;
  v_n         integer := 0;
begin
  select vinculada_en into v_vinculada from privado.copias_config;
  if v_vinculada is null then return 0; end if;
  select max(confirmada_en) into v_ultima from privado.copias_seguridad where tipo = 'base';
  if greatest(v_vinculada, v_ultima) > p_ahora - interval '36 hours' then return 0; end if;
  for v_empresa in select id from public.empresas where activo loop
    perform privado.avisar_con_permiso('configuracion.administrar', v_empresa, null, 'sistema.copia',
      'No se está guardando la copia de seguridad',
      case when v_ultima is null then 'Todavía no llegó ninguna copia a Google Drive.'
           else 'La última copia llegó a Google Drive el ' ||
                to_char(v_ultima at time zone 'America/Argentina/Buenos_Aires', 'DD/MM "a las" HH24:MI') || '.' end ||
        ' En la Ayuda está cómo volver a ponerla en marcha.',
      '/admin/ayuda/copias-de-seguridad', 'empresas', v_empresa);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke all on function privado.copia_hash(text), privado.copia_vincular(text, text), privado.copia_autorizada(text), privado.copia_desde(),
  privado.copia_anotar(text, bigint, bigint, text, timestamptz, uuid), privado.copia_confirmar(uuid, bigint), privado.revisar_copias(timestamptz)
  from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-copias', '7 12 * * *', 'select privado.revisar_copias()');
  end if;
end;
$$;
