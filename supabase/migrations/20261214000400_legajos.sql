-- =====================================================================================
-- Legajo de cada persona (ADR 093).
-- · usuarios.nombre_usuario: para entrar sin mail. Por defecto, la primera letra del nombre y el apellido
--   ("mgomez"); si ya existe, "mgomez2", "mgomez3"... Único en todo el sistema.
-- · legajos: los datos de la persona en cada empresa (documento, nacimiento, domicilio, emergencias, sector,
--   ingreso, vehículo a cargo, registro de conducir y talles de ropa). Lo completa la persona (al aceptar la
--   invitación o desde "Mi legajo") o quien la invita / edita usuarios. Solo con public.guardar_legajo.
-- · Foto: la misma de "Mi perfil" (fotos_perfil, ADR 067); ahora también la puede cargar quien edita usuarios.
-- · public.email_para_ingresar: el ingreso con nombre de usuario busca el mail (sin sesión).
-- · Personas sin mail: la Edge Function "invitar" les crea un mail interno "<usuario>@sin-mail.invalid"
--   (dominio reservado: nunca llega nada) y la invitación se comparte por WhatsApp con un enlace.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Nombre de usuario
-- -------------------------------------------------------------------------------------
create or replace function privado.limpiar_para_usuario(p text)
returns text
language sql immutable
set search_path = ''
as $$
  select regexp_replace(translate(lower(coalesce(p, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), '[^a-z0-9]', '', 'g');
$$;

-- Primer nombre de usuario libre para esa persona ("mgomez", "mgomez2"...). Si no hay apellido, toma la
-- segunda palabra del nombre ("Ana Administradora" → "aadministradora").
create or replace function privado.generar_nombre_usuario(p_nombre text, p_apellido text, p_excluir uuid default null)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_nombre   text := trim(coalesce(p_nombre, ''));
  v_apellido text := trim(coalesce(p_apellido, ''));
  v_base     text;
  v_prueba   text;
  n          integer := 1;
begin
  if v_apellido = '' and position(' ' in v_nombre) > 0 then
    v_apellido := substr(v_nombre, position(' ' in v_nombre) + 1);
    v_nombre := split_part(v_nombre, ' ', 1);
  end if;
  v_base := left(privado.limpiar_para_usuario(v_nombre), 1) || privado.limpiar_para_usuario(v_apellido);
  if length(v_base) < 3 then
    v_base := v_base || 'usuario';
  end if;
  v_base := left(v_base, 26);
  v_prueba := v_base;
  while exists (select 1 from public.usuarios u where u.nombre_usuario = v_prueba and u.id is distinct from p_excluir) loop
    n := n + 1;
    v_prueba := v_base || n::text;
  end loop;
  return v_prueba;
end;
$$;

alter table public.usuarios add column nombre_usuario text
  check (nombre_usuario is null or nombre_usuario ~ '^[a-z0-9][a-z0-9._-]{2,29}$');
create unique index usuarios_nombre_usuario_uq on public.usuarios (nombre_usuario);

do $$
declare
  r record;
begin
  for r in select u.id, u.nombre, u.apellido from public.usuarios u where u.nombre_usuario is null order by u.creado_en, u.id loop
    update public.usuarios set nombre_usuario = privado.generar_nombre_usuario(r.nombre, r.apellido, r.id) where id = r.id;
  end loop;
end;
$$;

-- Al crearse la cuenta: nombre, apellido, teléfono y nombre de usuario (el pedido, si está libre).
create or replace function privado.crear_perfil_usuario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_nombre   text := left(coalesce(new.raw_user_meta_data ->> 'nombre', ''), 80);
  v_apellido text := left(coalesce(new.raw_user_meta_data ->> 'apellido', ''), 80);
  v_pedido   text := lower(coalesce(new.raw_user_meta_data ->> 'nombre_usuario', ''));
  v_telefono text := nullif(left(coalesce(new.raw_user_meta_data ->> 'telefono', ''), 30), '');
begin
  if v_pedido !~ '^[a-z0-9][a-z0-9._-]{2,29}$' or exists (select 1 from public.usuarios u where u.nombre_usuario = v_pedido) then
    v_pedido := privado.generar_nombre_usuario(v_nombre, v_apellido);
  end if;
  insert into public.usuarios (id, nombre, apellido, telefono, nombre_usuario)
  values (new.id, v_nombre, v_apellido, v_telefono, v_pedido)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Cualquier usuario nuevo creado de otra forma también recibe uno.
create or replace function privado.completar_nombre_usuario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.nombre_usuario is null then
    new.nombre_usuario := privado.generar_nombre_usuario(new.nombre, new.apellido, new.id);
  end if;
  new.nombre_usuario := lower(new.nombre_usuario);
  return new;
end;
$$;
create trigger completar_nombre_usuario before insert or update of nombre_usuario on public.usuarios
  for each row execute function privado.completar_nombre_usuario();

-- Propuesta para el formulario de invitación.
create or replace function public.proponer_nombre_usuario(p_nombre text, p_apellido text)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Ingresá de nuevo.' using errcode = '42501';
  end if;
  return privado.generar_nombre_usuario(p_nombre, p_apellido);
end;
$$;
revoke all on function public.proponer_nombre_usuario(text, text) from public, anon;
grant execute on function public.proponer_nombre_usuario(text, text) to authenticated;

-- Ingreso con nombre de usuario: devuelve el mail con el que se entra (o nada). Sin sesión.
create or replace function public.email_para_ingresar(p_usuario text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select au.email::text
  from public.usuarios u join auth.users au on au.id = u.id
  where u.nombre_usuario = lower(trim(p_usuario)) and u.activo
  limit 1;
$$;
revoke all on function public.email_para_ingresar(text) from public;
grant execute on function public.email_para_ingresar(text) to anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Legajos
-- -------------------------------------------------------------------------------------
create table public.legajos (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null references public.empresas (id),
  usuario_id            uuid not null references public.usuarios (id),
  dni                   text check (dni is null or dni ~ '^[0-9]{7,8}$'),
  cuil                  text check (cuil is null or cuil ~ '^[0-9]{2}-[0-9]{8}-[0-9]$'),
  fecha_nacimiento      date check (fecha_nacimiento is null or fecha_nacimiento between '1900-01-01' and current_date),
  domicilio             text check (domicilio is null or length(domicilio) <= 200),
  contacto_emergencia   text check (contacto_emergencia is null or length(contacto_emergencia) <= 80),
  telefono_emergencia   text check (telefono_emergencia is null or length(telefono_emergencia) <= 30),
  sector                text check (sector is null or length(sector) <= 60),
  fecha_ingreso         date,
  vehiculo              text check (vehiculo is null or length(vehiculo) <= 80),
  registro_vence        date,
  talle_remera          text check (talle_remera is null or length(talle_remera) <= 10),
  talle_pantalon        text check (talle_pantalon is null or length(talle_pantalon) <= 10),
  talle_calzado         text check (talle_calzado is null or length(talle_calzado) <= 10),
  talle_campera         text check (talle_campera is null or length(talle_campera) <= 10),
  version               integer not null default 1,
  creado_en             timestamptz not null default now(),
  creado_por            uuid,
  actualizado_en        timestamptz not null default now(),
  actualizado_por       uuid,
  unique (empresa_id, usuario_id)
);
create trigger antes_de_guardar before insert or update on public.legajos for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.legajos for each row execute function privado.auditar();
alter table public.legajos enable row level security;
create policy legajos_ver on public.legajos for select to authenticated
  using (usuario_id = auth.uid() or privado.tiene_permiso('usuarios.ver', empresa_id));
-- Se guardan solo con public.guardar_legajo.
revoke all on public.legajos from anon, authenticated;
grant select on public.legajos to authenticated;

-- ¿Puede quien está conectado cambiar el legajo de esa persona en esa empresa?
create or replace function privado.puede_editar_legajo(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario)
     and ((p_usuario = auth.uid() and privado.es_miembro(p_empresa))
          or privado.tiene_permiso('usuarios.editar', p_empresa)
          or privado.tiene_permiso('usuarios.invitar', p_empresa));
$$;

-- Todo el legajo (lo ve la persona y quien ve usuarios).
create or replace function public.legajo(p_empresa uuid, p_usuario uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not (p_usuario = auth.uid() and privado.es_miembro(p_empresa)) and not privado.tiene_permiso('usuarios.ver', p_empresa) then
    raise exception 'No tenés permiso para ver este legajo.' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'usuario_id', u.id,
    'nombre', u.nombre,
    'apellido', u.apellido,
    'telefono', u.telefono,
    'email', au.email,
    'nombre_usuario', u.nombre_usuario,
    'rol', r.nombre,
    'activo', m.activo and u.activo,
    'ultimo_ingreso', au.last_sign_in_at,
    'dni', l.dni, 'cuil', l.cuil, 'fecha_nacimiento', l.fecha_nacimiento, 'domicilio', l.domicilio,
    'contacto_emergencia', l.contacto_emergencia, 'telefono_emergencia', l.telefono_emergencia,
    'sector', l.sector, 'fecha_ingreso', l.fecha_ingreso, 'vehiculo', l.vehiculo, 'registro_vence', l.registro_vence,
    'talle_remera', l.talle_remera, 'talle_pantalon', l.talle_pantalon,
    'talle_calzado', l.talle_calzado, 'talle_campera', l.talle_campera,
    'version', coalesce(l.version, 0),
    'especialidades', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre) order by a.nombre)
      from public.tecnico_especialidades te join public.areas_gestion a on a.id = te.area_gestion_id
      where te.empresa_id = p_empresa and te.usuario_id = u.id), '[]'::jsonb),
    'foto', (select f.ruta from public.fotos_perfil f
             where f.empresa_id = p_empresa and f.usuario_id = u.id order by f.creado_en desc limit 1))
  into v
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join auth.users au on au.id = u.id
  join public.roles r on r.id = m.rol_id
  left join public.legajos l on l.empresa_id = m.empresa_id and l.usuario_id = m.usuario_id
  where m.empresa_id = p_empresa and m.usuario_id = p_usuario;
  return v;
end;
$$;

-- Guarda el legajo y los datos de la cuenta (nombre, apellido, teléfono y nombre de usuario).
-- p_version: la del legajo leído (0 si todavía no tenía). Devuelve la nueva versión.
create or replace function public.guardar_legajo(p_empresa uuid, p_usuario uuid, p_datos jsonb, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_actual  public.legajos;
  v_usuario text := lower(trim(coalesce(p_datos ->> 'nombre_usuario', '')));
  v_nombre  text := trim(coalesce(p_datos ->> 'nombre', ''));
  v_version integer;
  t         text := nullif(trim(coalesce(p_datos ->> 'telefono', '')), '');
begin
  if not privado.puede_editar_legajo(p_empresa, p_usuario) then
    raise exception 'No tenés permiso para cambiar este legajo.' using errcode = '42501';
  end if;
  if v_nombre = '' then
    raise exception 'Escribí el nombre.' using errcode = '22023';
  end if;
  if v_usuario !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then
    raise exception 'El nombre de usuario lleva de 3 a 30 letras o números, sin espacios.' using errcode = '22023';
  end if;
  if exists (select 1 from public.usuarios u where u.nombre_usuario = v_usuario and u.id <> p_usuario) then
    raise exception 'Ese nombre de usuario ya lo usa otra persona.' using errcode = '22023';
  end if;
  update public.usuarios
     set nombre = left(v_nombre, 80),
         apellido = left(trim(coalesce(p_datos ->> 'apellido', '')), 80),
         telefono = left(t, 30),
         nombre_usuario = v_usuario
   where id = p_usuario;

  select * into v_actual from public.legajos where empresa_id = p_empresa and usuario_id = p_usuario;
  if v_actual.id is null then
    if coalesce(p_version, 0) <> 0 then
      raise exception 'Otra persona modificó este legajo.' using errcode = '40001', hint = 'conflicto_version';
    end if;
    insert into public.legajos (empresa_id, usuario_id) values (p_empresa, p_usuario) returning * into v_actual;
    v_version := v_actual.version;
  else
    v_version := p_version;
  end if;
  update public.legajos set
    dni = nullif(regexp_replace(coalesce(p_datos ->> 'dni', ''), '[^0-9]', '', 'g'), ''),
    cuil = nullif(trim(coalesce(p_datos ->> 'cuil', '')), ''),
    fecha_nacimiento = nullif(p_datos ->> 'fecha_nacimiento', '')::date,
    domicilio = nullif(trim(coalesce(p_datos ->> 'domicilio', '')), ''),
    contacto_emergencia = nullif(trim(coalesce(p_datos ->> 'contacto_emergencia', '')), ''),
    telefono_emergencia = nullif(trim(coalesce(p_datos ->> 'telefono_emergencia', '')), ''),
    sector = nullif(trim(coalesce(p_datos ->> 'sector', '')), ''),
    fecha_ingreso = nullif(p_datos ->> 'fecha_ingreso', '')::date,
    vehiculo = nullif(trim(coalesce(p_datos ->> 'vehiculo', '')), ''),
    registro_vence = nullif(p_datos ->> 'registro_vence', '')::date,
    talle_remera = nullif(trim(coalesce(p_datos ->> 'talle_remera', '')), ''),
    talle_pantalon = nullif(trim(coalesce(p_datos ->> 'talle_pantalon', '')), ''),
    talle_calzado = nullif(trim(coalesce(p_datos ->> 'talle_calzado', '')), ''),
    talle_campera = nullif(trim(coalesce(p_datos ->> 'talle_campera', '')), ''),
    version = v_version
  where id = v_actual.id
  returning version into v_version;
  return v_version;
end;
$$;
revoke all on function public.guardar_legajo(uuid, uuid, jsonb, integer) from public, anon;
grant execute on function public.guardar_legajo(uuid, uuid, jsonb, integer) to authenticated;
revoke all on function public.legajo(uuid, uuid) from public, anon;
grant execute on function public.legajo(uuid, uuid) to authenticated;

-- Sectores ya usados en la empresa (sugerencias del campo Sector).
create or replace function public.sectores_legajo(p_empresa uuid)
returns setof text
language sql stable security definer
set search_path = ''
as $$
  select distinct l.sector from public.legajos l
  where l.empresa_id = p_empresa and l.sector is not null and privado.es_miembro(p_empresa)
  order by 1;
$$;

-- -------------------------------------------------------------------------------------
-- Foto: también la carga quien edita usuarios (o invita), para cualquier persona de la empresa.
-- -------------------------------------------------------------------------------------
create or replace function privado.puede_subir_foto_perfil(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
  v_usuario uuid;
begin
  if p_ruta !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then
    return false;
  end if;
  v_empresa := split_part(p_ruta, '/', 1)::uuid;
  v_usuario := split_part(p_ruta, '/', 2)::uuid;
  if v_usuario = auth.uid() then
    return exists (select 1 from public.membresias m where m.usuario_id = auth.uid() and m.activo and m.empresa_id = v_empresa);
  end if;
  return privado.puede_editar_legajo(v_empresa, v_usuario);
end;
$$;

create or replace function public.guardar_foto_legajo(p_empresa uuid, p_usuario uuid, p_ruta text, p_sha256 text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if split_part(p_ruta, '/', 1) <> p_empresa::text or split_part(p_ruta, '/', 2) <> p_usuario::text
     or not privado.puede_subir_foto_perfil(p_ruta) then
    raise exception 'No podés cargar esa foto.' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects o
                 where o.bucket_id = 'fotos-perfil' and o.name = p_ruta and o.owner_id = auth.uid()::text) then
    raise exception 'La foto no se subió. Probá de nuevo.' using errcode = 'P0002';
  end if;
  insert into public.fotos_perfil (empresa_id, usuario_id, ruta, sha256)
  values (p_empresa, p_usuario, p_ruta, p_sha256)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.guardar_foto_legajo(uuid, uuid, text, text) from public, anon;
grant execute on function public.guardar_foto_legajo(uuid, uuid, text, text) to authenticated;

-- La lista de usuarios ahora trae el nombre de usuario y el teléfono.
drop function public.usuarios_empresa(uuid);
create function public.usuarios_empresa(p_empresa uuid)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text, rol_id uuid, rol_nombre text,
               locales uuid[], activo boolean, ultimo_ingreso timestamptz, version integer,
               nombre_usuario text, telefono text)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('usuarios.ver', p_empresa) then
    raise exception 'No tenés permiso para ver los usuarios.' using errcode = '42501';
  end if;
  return query
  select m.id, u.id, u.nombre, u.apellido, au.email::text, r.id, r.nombre,
         coalesce((select array_agg(ml.local_id order by ml.local_id) from public.membresia_locales ml where ml.membresia_id = m.id), '{}'),
         m.activo and u.activo, au.last_sign_in_at, m.version, u.nombre_usuario, u.telefono
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join auth.users au     on au.id = u.id
  join public.roles r    on r.id = m.rol_id
  where m.empresa_id = p_empresa
  order by lower(u.nombre), lower(u.apellido), au.email;
end;
$$;
revoke all on function public.usuarios_empresa(uuid) from public, anon;
grant execute on function public.usuarios_empresa(uuid) to authenticated;
revoke all on function public.sectores_legajo(uuid) from public, anon;
grant execute on function public.sectores_legajo(uuid) to authenticated;
