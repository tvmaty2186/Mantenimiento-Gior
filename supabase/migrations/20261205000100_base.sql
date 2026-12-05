-- =====================================================================================
-- Fase 0 – Base: empresas, usuarios, locales (mínimo), roles y permisos configurables,
-- auditoría, eventos (bandeja de salida), operaciones idempotentes y contadores.
-- Ver docs/05-modelo-de-datos.md, docs/06-seguridad-roles-permisos.md y docs/10-backend-y-datos.md
-- =====================================================================================

create extension if not exists pgcrypto;

-- Esquema privado: funciones internas que no se exponen por la API.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- Por defecto, el rol anónimo no accede a nada.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema privado revoke execute on functions from public;

-- -------------------------------------------------------------------------------------
-- Tipos
-- -------------------------------------------------------------------------------------
create type public.alcance_permiso as enum ('propio', 'locales_asignados', 'empresa');
create type public.actor_tipo as enum ('usuario', 'sistema', 'agente_ia');
create type public.estado_operacion as enum ('aplicada', 'aplicada_con_alerta', 'en_conflicto', 'rechazada');

-- -------------------------------------------------------------------------------------
-- Tablas
-- -------------------------------------------------------------------------------------
create table public.empresas (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null check (length(trim(nombre)) between 1 and 120),
  cuit            text check (cuit is null or cuit ~ '^\d{2}-?\d{8}-?\d$'),
  contacto        jsonb not null default '{}'::jsonb,
  logo_url        text,
  configuracion   jsonb not null default '{}'::jsonb,
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);

create table public.usuarios (
  id              uuid primary key references auth.users (id) on delete cascade,
  nombre          text not null default '' check (length(nombre) <= 80),
  apellido        text not null default '' check (length(apellido) <= 80),
  telefono        text check (telefono is null or length(telefono) <= 30),
  es_superadmin   boolean not null default false,
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);

-- Locales: estructura mínima en Fase 0 (la Fase 1 agrega ubicación y demás campos).
create table public.locales (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 120),
  codigo          text check (codigo is null or length(codigo) <= 30),
  direccion       text check (direccion is null or length(direccion) <= 250),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, codigo)
);
create index locales_empresa_idx on public.locales (empresa_id, nombre);

-- Catálogo de permisos (definido en packages/shared/src/permisos.ts; sincronizado por migración).
create table public.permisos (
  codigo      text primary key check (codigo ~ '^[a-z_]+\.[a-z_]+$'),
  modulo      text not null,
  descripcion text not null,
  alcances    public.alcance_permiso[] not null check (cardinality(alcances) > 0)
);

create table public.roles (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid references public.empresas (id),   -- null = plantilla global
  nombre          text not null check (length(trim(nombre)) between 1 and 60),
  descripcion     text not null default '' check (length(descripcion) <= 250),
  es_plantilla    boolean not null default false,
  plantilla_origen_id uuid references public.roles (id),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  check ((empresa_id is null) = es_plantilla)
);
create unique index roles_nombre_empresa_uq on public.roles (coalesce(empresa_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(nombre));

create table public.rol_permisos (
  rol_id          uuid not null references public.roles (id) on delete cascade,
  permiso_codigo  text not null references public.permisos (codigo) on update cascade,
  alcance         public.alcance_permiso not null,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  primary key (rol_id, permiso_codigo)
);
create index rol_permisos_permiso_idx on public.rol_permisos (permiso_codigo);

create table public.membresias (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references public.usuarios (id),
  empresa_id      uuid not null references public.empresas (id),
  rol_id          uuid not null references public.roles (id),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (usuario_id, empresa_id)
);
create index membresias_empresa_idx on public.membresias (empresa_id, activo);
create index membresias_rol_idx on public.membresias (rol_id);

create table public.membresia_locales (
  membresia_id    uuid not null references public.membresias (id) on delete cascade,
  local_id        uuid not null references public.locales (id),
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  primary key (membresia_id, local_id)
);
create index membresia_locales_local_idx on public.membresia_locales (local_id);

-- Auditoría (inmutable, particionada por mes).
create table public.auditoria (
  id            uuid not null default gen_random_uuid(),
  empresa_id    uuid,
  actor_id      uuid,
  actor_tipo    public.actor_tipo not null default 'usuario',
  accion        text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  tabla         text not null,
  registro_id   uuid,
  datos_antes   jsonb,
  datos_despues jsonb,
  operacion_id  uuid,
  correlacion_id uuid,
  creado_en     timestamptz not null default now(),
  primary key (id, creado_en)
) partition by range (creado_en);
create index auditoria_empresa_fecha_idx on public.auditoria (empresa_id, creado_en desc);
create index auditoria_registro_idx on public.auditoria (tabla, registro_id);

-- Eventos de dominio (bandeja de salida transaccional; inmutable, particionada por mes).
create table public.eventos (
  id             uuid not null default gen_random_uuid(),
  empresa_id     uuid,
  tipo           text not null check (tipo ~ '^[a-z_]+\.[a-z_]+$'),
  entidad        text not null,
  entidad_id     uuid,
  datos          jsonb not null default '{}'::jsonb,
  actor_id       uuid,
  actor_tipo     public.actor_tipo not null default 'usuario',
  operacion_id   uuid,
  correlacion_id uuid,
  creado_en      timestamptz not null default now(),
  primary key (id, creado_en)
) partition by range (creado_en);
create index eventos_entidad_idx on public.eventos (entidad, entidad_id);
create index eventos_tipo_fecha_idx on public.eventos (tipo, creado_en);

-- Operaciones idempotentes (no se particiona: la clave debe ser única globalmente;
-- se depuran registros antiguos con una tarea programada).
create table public.operaciones (
  operacion_id     uuid primary key,
  usuario_id       uuid,
  dispositivo_id   uuid,
  tipo             text not null,
  estado           public.estado_operacion not null,
  resultado        jsonb not null default '{}'::jsonb,
  hora_dispositivo timestamptz,
  recibida_en      timestamptz not null default now()
);
create index operaciones_usuario_idx on public.operaciones (usuario_id, recibida_en desc);

-- Numeración correlativa por empresa y tipo (OT, ticket, solicitud, entrega…).
create table public.contadores (
  empresa_id uuid not null references public.empresas (id),
  tipo       text not null,
  ultimo     bigint not null default 0,
  primary key (empresa_id, tipo)
);

-- -------------------------------------------------------------------------------------
-- Particiones mensuales
-- -------------------------------------------------------------------------------------
create or replace function privado.crear_particiones_mensuales(p_tabla text, p_meses integer default 12)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_inicio date := date_trunc('month', now())::date;
  v_desde  date;
  v_hasta  date;
  v_nombre text;
begin
  execute format('create table if not exists public.%I partition of public.%I default',
                 p_tabla || '_default', p_tabla);
  for i in 0 .. p_meses loop
    v_desde  := (v_inicio + make_interval(months => i))::date;
    v_hasta  := (v_desde + interval '1 month')::date;
    v_nombre := format('%s_%s', p_tabla, to_char(v_desde, 'YYYY_MM'));
    if to_regclass('public.' || v_nombre) is null then
      execute format('create table public.%I partition of public.%I for values from (%L) to (%L)',
                     v_nombre, p_tabla, v_desde, v_hasta);
    end if;
  end loop;
end;
$$;

do $$ begin
  perform privado.crear_particiones_mensuales('auditoria', 12);
  perform privado.crear_particiones_mensuales('eventos', 12);
end $$;

-- -------------------------------------------------------------------------------------
-- Funciones de permisos
-- -------------------------------------------------------------------------------------
create or replace function privado.es_superadmin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select u.es_superadmin and u.activo from public.usuarios u where u.id = auth.uid()),
    false);
$$;

-- Alcance que tiene el usuario actual para un permiso en una empresa (null = no lo tiene).
create or replace function privado.alcance_actual(p_permiso text, p_empresa uuid)
returns public.alcance_permiso
language sql stable security definer
set search_path = ''
as $$
  select case
    when privado.es_superadmin() then 'empresa'::public.alcance_permiso
    else (
      select rp.alcance
      from public.membresias m
      join public.usuarios u      on u.id = m.usuario_id and u.activo
      join public.roles r         on r.id = m.rol_id and r.activo
      join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = p_permiso
      join public.empresas e      on e.id = m.empresa_id and e.activo
      where m.usuario_id = auth.uid()
        and m.empresa_id = p_empresa
        and m.activo
    )
  end;
$$;

-- ¿El usuario actual tiene el permiso sobre esta empresa / local / registro propio?
create or replace function privado.tiene_permiso(
  p_permiso     text,
  p_empresa     uuid,
  p_local       uuid default null,
  p_propietario uuid default null
)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_alcance public.alcance_permiso;
begin
  if auth.uid() is null or p_empresa is null then
    return false;
  end if;
  v_alcance := privado.alcance_actual(p_permiso, p_empresa);
  if v_alcance is null then
    return false;
  elsif v_alcance = 'empresa' then
    return true;
  elsif v_alcance = 'locales_asignados' then
    return (p_local is not null and exists (
              select 1
              from public.membresias m
              join public.membresia_locales ml on ml.membresia_id = m.id
              where m.usuario_id = auth.uid() and m.empresa_id = p_empresa
                and m.activo and ml.local_id = p_local))
        or (p_propietario is not null and p_propietario = auth.uid());
  else -- propio
    return p_propietario is not null and p_propietario = auth.uid();
  end if;
end;
$$;

create or replace function privado.es_miembro(p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.es_superadmin() or exists (
    select 1 from public.membresias m
    where m.usuario_id = auth.uid() and m.empresa_id = p_empresa and m.activo);
$$;

create or replace function privado.empresa_del_rol(p_rol uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$ select r.empresa_id from public.roles r where r.id = p_rol; $$;

create or replace function privado.empresa_de_membresia(p_membresia uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$ select m.empresa_id from public.membresias m where m.id = p_membresia; $$;

-- ¿El usuario actual puede ver la ficha de otro usuario? (comparten empresa y tiene usuarios.ver)
create or replace function privado.puede_ver_usuario(p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_usuario = auth.uid() or privado.es_superadmin() or exists (
    select 1 from public.membresias m
    where m.usuario_id = p_usuario and privado.tiene_permiso('usuarios.ver', m.empresa_id));
$$;

-- ¿La empresa tiene al menos un administrador activo? (rol activo con roles.administrar a nivel empresa)
create or replace function privado.empresa_tiene_admin(p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles r         on r.id = m.rol_id and r.activo
    join public.rol_permisos rp on rp.rol_id = r.id
                               and rp.permiso_codigo = 'roles.administrar'
                               and rp.alcance = 'empresa'
    where m.empresa_id = p_empresa and m.activo);
$$;

-- -------------------------------------------------------------------------------------
-- Eventos, contadores
-- -------------------------------------------------------------------------------------
create or replace function privado.emitir_evento(
  p_tipo text, p_entidad text, p_entidad_id uuid, p_empresa uuid, p_datos jsonb default '{}'::jsonb)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.eventos (empresa_id, tipo, entidad, entidad_id, datos, actor_id, operacion_id, correlacion_id)
  values (p_empresa, p_tipo, p_entidad, p_entidad_id, coalesce(p_datos, '{}'::jsonb), auth.uid(),
          nullif(current_setting('app.operacion_id', true), '')::uuid,
          nullif(current_setting('app.correlacion_id', true), '')::uuid);
$$;

create or replace function privado.siguiente_numero(p_empresa uuid, p_tipo text)
returns bigint
language sql security definer
set search_path = ''
as $$
  insert into public.contadores as c (empresa_id, tipo, ultimo)
  values (p_empresa, p_tipo, 1)
  on conflict (empresa_id, tipo) do update set ultimo = c.ultimo + 1
  returning c.ultimo;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers genéricos
-- -------------------------------------------------------------------------------------

-- Completa creado_por / actualizado_* y aplica bloqueo optimista por columna `version`:
-- si el cliente envía una versión distinta de la actual, alguien modificó el registro antes.
create or replace function privado.antes_de_guardar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.creado_por := coalesce(new.creado_por, auth.uid());
    if to_jsonb(new) ? 'actualizado_por' then
      new.actualizado_por := coalesce(new.actualizado_por, auth.uid());
    end if;
  else
    if new.version is distinct from old.version then
      raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.'
        using errcode = '40001', hint = 'conflicto_version';
    end if;
    new.version         := old.version + 1;
    new.creado_en       := old.creado_en;
    new.creado_por      := old.creado_por;
    new.actualizado_en  := now();
    new.actualizado_por := auth.uid();
  end if;
  return new;
end;
$$;

-- Auditoría genérica: registra antes/después de cada cambio.
create or replace function privado.auditar()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_fila    jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_empresa uuid;
  v_id      uuid;
begin
  v_empresa := case
    when tg_table_name = 'empresas'          then (v_fila ->> 'id')::uuid
    when v_fila ? 'empresa_id'               then (v_fila ->> 'empresa_id')::uuid
    when tg_table_name = 'rol_permisos'      then privado.empresa_del_rol((v_fila ->> 'rol_id')::uuid)
    when tg_table_name = 'membresia_locales' then privado.empresa_de_membresia((v_fila ->> 'membresia_id')::uuid)
    else null
  end;
  v_id := coalesce((v_fila ->> 'id')::uuid, (v_fila ->> 'rol_id')::uuid, (v_fila ->> 'membresia_id')::uuid);

  insert into public.auditoria (empresa_id, actor_id, actor_tipo, accion, tabla, registro_id,
                                datos_antes, datos_despues, operacion_id, correlacion_id)
  values (v_empresa, auth.uid(),
          coalesce(nullif(current_setting('app.actor_tipo', true), ''), 'usuario')::public.actor_tipo,
          tg_op, tg_table_name, v_id,
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
          nullif(current_setting('app.operacion_id', true), '')::uuid,
          nullif(current_setting('app.correlacion_id', true), '')::uuid);
  return null;
end;
$$;

-- Evidencias inmutables: no se modifican ni se borran.
create or replace function privado.impedir_cambios()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Los registros de % no se pueden modificar ni eliminar.', tg_table_name
    using errcode = '42501';
end;
$$;

-- -------------------------------------------------------------------------------------
-- Reglas de negocio de roles y membresías
-- -------------------------------------------------------------------------------------

-- El alcance asignado debe estar permitido por el permiso.
create or replace function privado.validar_rol_permiso()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_permitidos public.alcance_permiso[];
  v_empresa    uuid;
  v_mio        public.alcance_permiso;
begin
  select p.alcances into v_permitidos from public.permisos p where p.codigo = new.permiso_codigo;
  if not (new.alcance = any (v_permitidos)) then
    raise exception 'El alcance "%" no está permitido para el permiso %.', new.alcance, new.permiso_codigo
      using errcode = '22023';
  end if;

  -- Nadie puede otorgar más de lo que tiene (salvo superadministrador).
  if auth.uid() is not null and not privado.es_superadmin() then
    v_empresa := privado.empresa_del_rol(new.rol_id);
    v_mio := privado.alcance_actual(new.permiso_codigo, v_empresa);
    if v_mio is null or v_mio < new.alcance then
      raise exception 'No podés otorgar el permiso % con alcance "%" porque no lo tenés.',
        new.permiso_codigo, new.alcance using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- El rol asignado debe pertenecer a la misma empresa, y nadie puede asignar un rol con más
-- permisos que los propios (salvo superadministrador).
create or replace function privado.validar_membresia()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_faltante text;
begin
  if privado.empresa_del_rol(new.rol_id) is distinct from new.empresa_id then
    raise exception 'El rol no pertenece a la empresa.' using errcode = '22023';
  end if;

  if auth.uid() is not null and not privado.es_superadmin()
     and (tg_op = 'INSERT' or new.rol_id is distinct from old.rol_id) then
    select rp.permiso_codigo into v_faltante
    from public.rol_permisos rp
    where rp.rol_id = new.rol_id
      and coalesce(privado.alcance_actual(rp.permiso_codigo, new.empresa_id) < rp.alcance, true)
    limit 1;
    if v_faltante is not null then
      raise exception 'No podés asignar este rol: incluye el permiso % que no tenés.', v_faltante
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace function privado.validar_membresia_local()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if privado.empresa_de_membresia(new.membresia_id) is distinct from
     (select l.empresa_id from public.locales l where l.id = new.local_id) then
    raise exception 'El local no pertenece a la empresa de la membresía.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Una empresa activa nunca queda sin administrador (se verifica al final de la transacción).
create or replace function privado.verificar_admin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_empresas uuid[];
  v_empresa  uuid;
begin
  -- IF separados: cada rama referencia columnas que solo existen en su tabla.
  if tg_table_name in ('membresias', 'roles') then
    v_empresas := array[old.empresa_id];
  elsif tg_table_name = 'rol_permisos' then
    v_empresas := array[privado.empresa_del_rol(old.rol_id)];
  elsif tg_table_name = 'usuarios' then
    v_empresas := array(select m.empresa_id from public.membresias m where m.usuario_id = old.id);
  end if;
  foreach v_empresa in array coalesce(v_empresas, '{}') loop
    if v_empresa is not null
       and exists (select 1 from public.empresas e where e.id = v_empresa and e.activo)
       and not privado.empresa_tiene_admin(v_empresa) then
      raise exception 'La empresa debe tener al menos un administrador activo.'
        using errcode = '23514', hint = 'ultimo_administrador';
    end if;
  end loop;
  return null;
end;
$$;

-- Solo el superadministrador cambia `activo` de un usuario (desactivación global).
create or replace function privado.validar_usuario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not privado.es_superadmin() then
    if new.activo is distinct from old.activo or new.es_superadmin is distinct from old.es_superadmin then
      raise exception 'Solo el superadministrador puede activar o desactivar usuarios.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Un usuario con solo usuarios.desactivar puede cambiar `activo` de la membresía, pero no el rol.
create or replace function privado.validar_cambio_membresia()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not privado.es_superadmin()
     and (new.rol_id is distinct from old.rol_id or new.usuario_id is distinct from old.usuario_id
          or new.empresa_id is distinct from old.empresa_id)
     and not privado.tiene_permiso('usuarios.editar', old.empresa_id) then
    raise exception 'No tenés permiso para cambiar el rol de este usuario.' using errcode = '42501';
  end if;
  if new.activo is distinct from old.activo and auth.uid() is not null and not privado.es_superadmin()
     and not privado.tiene_permiso('usuarios.desactivar', old.empresa_id) then
    raise exception 'No tenés permiso para activar o desactivar usuarios.' using errcode = '42501';
  end if;
  if new.usuario_id is distinct from old.usuario_id or new.empresa_id is distinct from old.empresa_id then
    raise exception 'No se puede cambiar el usuario ni la empresa de una membresía.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Al crearse un usuario de autenticación, se crea su perfil.
create or replace function privado.crear_perfil_usuario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.usuarios (id, nombre, apellido)
  values (new.id,
          left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 80),
          left(coalesce(new.raw_user_meta_data ->> 'apellido', ''), 80))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Asignación de triggers
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.empresas   for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.usuarios   for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.locales    for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.roles      for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.membresias for each row execute function privado.antes_de_guardar();

create trigger auditar after insert or update or delete on public.empresas          for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.usuarios          for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.locales           for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.roles             for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.rol_permisos      for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.membresias        for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.membresia_locales for each row execute function privado.auditar();

create trigger inmutable before update or delete on public.auditoria for each row execute function privado.impedir_cambios();
create trigger inmutable before update or delete on public.eventos   for each row execute function privado.impedir_cambios();

create trigger validar before insert or update on public.rol_permisos      for each row execute function privado.validar_rol_permiso();
create trigger validar before insert or update on public.membresias        for each row execute function privado.validar_membresia();
create trigger validar_usuario before update on public.usuarios for each row execute function privado.validar_usuario();
create trigger validar_cambio before update on public.membresias for each row execute function privado.validar_cambio_membresia();
create trigger validar before insert or update on public.membresia_locales for each row execute function privado.validar_membresia_local();

create constraint trigger ultimo_admin after update or delete on public.membresias
  deferrable initially deferred for each row execute function privado.verificar_admin();
create constraint trigger ultimo_admin after update or delete on public.roles
  deferrable initially deferred for each row execute function privado.verificar_admin();
create constraint trigger ultimo_admin after update or delete on public.rol_permisos
  deferrable initially deferred for each row execute function privado.verificar_admin();
create constraint trigger ultimo_admin after update on public.usuarios
  deferrable initially deferred for each row execute function privado.verificar_admin();

create trigger crear_perfil after insert on auth.users for each row execute function privado.crear_perfil_usuario();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas (RLS)
-- -------------------------------------------------------------------------------------
alter table public.empresas          enable row level security;
alter table public.usuarios          enable row level security;
alter table public.locales           enable row level security;
alter table public.permisos          enable row level security;
alter table public.roles             enable row level security;
alter table public.rol_permisos      enable row level security;
alter table public.membresias        enable row level security;
alter table public.membresia_locales enable row level security;
alter table public.auditoria         enable row level security;
alter table public.eventos           enable row level security;
alter table public.operaciones       enable row level security;
alter table public.contadores        enable row level security;

-- Empresas
create policy empresas_ver on public.empresas for select to authenticated
  using (privado.es_miembro(id));
create policy empresas_crear on public.empresas for insert to authenticated
  with check (privado.es_superadmin());
create policy empresas_editar on public.empresas for update to authenticated
  using (privado.es_superadmin() or privado.tiene_permiso('configuracion.administrar', id))
  with check (privado.es_superadmin() or privado.tiene_permiso('configuracion.administrar', id));

-- Usuarios
create policy usuarios_ver on public.usuarios for select to authenticated
  using (privado.puede_ver_usuario(id));
-- Cada persona edita sus datos personales; la desactivación global solo la hace el superadministrador.
-- (Un administrador de empresa desactiva la MEMBRESÍA del usuario en su empresa.)
create policy usuarios_editar on public.usuarios for update to authenticated
  using (id = auth.uid() or privado.es_superadmin())
  with check (id = auth.uid() or privado.es_superadmin());

-- Locales
create policy locales_ver on public.locales for select to authenticated
  using (privado.tiene_permiso('locales.ver', empresa_id, id));
create policy locales_crear on public.locales for insert to authenticated
  with check (privado.tiene_permiso('locales.crear', empresa_id));
create policy locales_editar on public.locales for update to authenticated
  using (privado.tiene_permiso('locales.editar', empresa_id, id))
  with check (privado.tiene_permiso('locales.editar', empresa_id, id));

-- Permisos (catálogo): lectura para usuarios autenticados.
create policy permisos_ver on public.permisos for select to authenticated using (true);

-- Roles
create policy roles_ver on public.roles for select to authenticated
  using (
    (empresa_id is null and auth.uid() is not null)
    or privado.tiene_permiso('roles.ver', empresa_id)
    or privado.tiene_permiso('usuarios.ver', empresa_id)
    or exists (select 1 from public.membresias m where m.rol_id = roles.id and m.usuario_id = auth.uid()));
create policy roles_crear on public.roles for insert to authenticated
  with check (case when empresa_id is null then privado.es_superadmin()
                   else privado.tiene_permiso('roles.administrar', empresa_id) end);
create policy roles_editar on public.roles for update to authenticated
  using (case when empresa_id is null then privado.es_superadmin()
              else privado.tiene_permiso('roles.administrar', empresa_id) end)
  with check (case when empresa_id is null then privado.es_superadmin()
                   else privado.tiene_permiso('roles.administrar', empresa_id) end);

-- Permisos de cada rol
create policy rol_permisos_ver on public.rol_permisos for select to authenticated
  using (exists (select 1 from public.roles r where r.id = rol_permisos.rol_id));  -- hereda la visibilidad del rol
create policy rol_permisos_crear on public.rol_permisos for insert to authenticated
  with check (case when privado.empresa_del_rol(rol_id) is null then privado.es_superadmin()
                   else privado.tiene_permiso('roles.administrar', privado.empresa_del_rol(rol_id)) end);
create policy rol_permisos_editar on public.rol_permisos for update to authenticated
  using (case when privado.empresa_del_rol(rol_id) is null then privado.es_superadmin()
              else privado.tiene_permiso('roles.administrar', privado.empresa_del_rol(rol_id)) end)
  with check (case when privado.empresa_del_rol(rol_id) is null then privado.es_superadmin()
                   else privado.tiene_permiso('roles.administrar', privado.empresa_del_rol(rol_id)) end);
create policy rol_permisos_quitar on public.rol_permisos for delete to authenticated
  using (case when privado.empresa_del_rol(rol_id) is null then privado.es_superadmin()
              else privado.tiene_permiso('roles.administrar', privado.empresa_del_rol(rol_id)) end);

-- Membresías (no se borran: se desactivan)
create policy membresias_ver on public.membresias for select to authenticated
  using (usuario_id = auth.uid() or privado.tiene_permiso('usuarios.ver', empresa_id));
create policy membresias_crear on public.membresias for insert to authenticated
  with check (privado.tiene_permiso('usuarios.invitar', empresa_id));
create policy membresias_editar on public.membresias for update to authenticated
  using (privado.tiene_permiso('usuarios.editar', empresa_id) or privado.tiene_permiso('usuarios.desactivar', empresa_id))
  with check (privado.tiene_permiso('usuarios.editar', empresa_id) or privado.tiene_permiso('usuarios.desactivar', empresa_id));

-- Locales asignados a cada membresía
create policy membresia_locales_ver on public.membresia_locales for select to authenticated
  using (exists (select 1 from public.membresias m where m.id = membresia_locales.membresia_id));
create policy membresia_locales_crear on public.membresia_locales for insert to authenticated
  with check (privado.tiene_permiso('usuarios.editar', privado.empresa_de_membresia(membresia_id)));
create policy membresia_locales_quitar on public.membresia_locales for delete to authenticated
  using (privado.tiene_permiso('usuarios.editar', privado.empresa_de_membresia(membresia_id)));

-- Auditoría: solo lectura con permiso.
create policy auditoria_ver on public.auditoria for select to authenticated
  using (privado.es_superadmin() or privado.tiene_permiso('auditoria.ver', empresa_id));

-- Eventos: solo superadministrador (los procesan funciones de servidor).
create policy eventos_ver on public.eventos for select to authenticated
  using (privado.es_superadmin());

-- Operaciones: cada usuario ve las suyas.
create policy operaciones_ver on public.operaciones for select to authenticated
  using (usuario_id = auth.uid() or privado.es_superadmin());

-- Contadores: sin acceso directo (solo mediante privado.siguiente_numero).

-- -------------------------------------------------------------------------------------
-- Privilegios por columna y tablas de solo servidor
-- -------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon;

-- El propio usuario solo puede cambiar sus datos personales; `activo` lo cambia quien
-- tiene usuarios.desactivar (la política lo controla). `es_superadmin` solo desde el servidor.
revoke insert, update, delete on public.usuarios from authenticated;
grant update (nombre, apellido, telefono, activo, version) on public.usuarios to authenticated;

revoke insert, update, delete, truncate on public.auditoria, public.eventos, public.operaciones,
  public.contadores, public.permisos from authenticated;
revoke delete, truncate on public.empresas, public.locales, public.roles, public.membresias from authenticated;
revoke update on public.rol_permisos from authenticated;
grant update (alcance) on public.rol_permisos to authenticated;
