-- =====================================================================================
-- Usuarios de la empresa e invitaciones por mail (ADR 031)
-- · public.usuarios_empresa: lista con email, rol, locales y si ya entró (quien tiene usuarios.ver).
-- · public.invitar_usuario: con usuarios.invitar. Si la persona ya tiene cuenta, la suma a la empresa;
--   si no, deja la invitación pendiente. El mail lo manda la función "invitar" (Edge Function con la clave de
--   servicio, que nunca sale de Supabase). Al crearse la cuenta, se aplican sus invitaciones pendientes.
-- · public.guardar_membresia: cambia rol, locales y activo (respeta los permisos de siempre por RLS).
-- · Nadie puede dar un rol con más permisos que los propios (privado.validar_membresia).
-- =====================================================================================

create type public.estado_invitacion as enum ('pendiente', 'aceptada', 'cancelada');

create table public.invitaciones (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  email           text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254 and email = lower(email)),
  nombre          text not null default '' check (length(nombre) <= 80),
  rol_id          uuid not null references public.roles (id),
  locales         uuid[] not null default '{}',
  estado          public.estado_invitacion not null default 'pendiente',
  usuario_id      uuid references public.usuarios (id),
  enviada_en      timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create unique index invitaciones_pendiente_idx on public.invitaciones (empresa_id, email) where estado = 'pendiente';
create index invitaciones_email_idx on public.invitaciones (email) where estado = 'pendiente';
create trigger antes_de_guardar before insert or update on public.invitaciones for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.invitaciones for each row execute function privado.auditar();
alter table public.invitaciones enable row level security;
create policy invitaciones_ver on public.invitaciones for select to authenticated
  using (privado.tiene_permiso('usuarios.ver', empresa_id) or privado.tiene_permiso('usuarios.invitar', empresa_id));
-- Se crean y cambian solo con las funciones de abajo.
revoke all on public.invitaciones from anon, authenticated;
grant select on public.invitaciones to authenticated;

-- -------------------------------------------------------------------------------------
-- Lista de usuarios de la empresa.
-- -------------------------------------------------------------------------------------
create or replace function public.usuarios_empresa(p_empresa uuid)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text, rol_id uuid, rol_nombre text,
               locales uuid[], activo boolean, ultimo_ingreso timestamptz, version integer)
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
         m.activo and u.activo, au.last_sign_in_at, m.version
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join auth.users au     on au.id = u.id
  join public.roles r    on r.id = m.rol_id
  where m.empresa_id = p_empresa
  order by lower(u.nombre), lower(u.apellido), au.email;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Validaciones comunes: el rol y los locales son de la empresa, y quien invita no da más de lo que tiene.
-- -------------------------------------------------------------------------------------
create or replace function privado.validar_rol_y_locales(p_empresa uuid, p_rol uuid, p_locales uuid[])
returns void
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_faltante text;
begin
  if not exists (select 1 from public.roles r where r.id = p_rol and r.empresa_id = p_empresa and r.activo) then
    raise exception 'Elegí un rol activo de la empresa.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(coalesce(p_locales, '{}')) l
             where not exists (select 1 from public.locales x where x.id = l and x.empresa_id = p_empresa)) then
    raise exception 'Uno de los locales no es de la empresa.' using errcode = '22023';
  end if;
  if not privado.es_superadmin() then
    select rp.permiso_codigo into v_faltante
    from public.rol_permisos rp
    where rp.rol_id = p_rol
      and coalesce(privado.alcance_actual(rp.permiso_codigo, p_empresa) < rp.alcance, true)
    limit 1;
    if v_faltante is not null then
      raise exception 'No podés dar este rol: incluye el permiso % que no tenés.', v_faltante using errcode = '42501';
    end if;
  end if;
end;
$$;

-- Roles que quien invita o edita puede dar (sin más permisos que los propios) y si usan locales.
create or replace function public.roles_asignables(p_empresa uuid)
returns table (id uuid, nombre text, usa_locales boolean)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not (privado.tiene_permiso('usuarios.invitar', p_empresa) or privado.tiene_permiso('usuarios.editar', p_empresa)) then
    raise exception 'No tenés permiso para asignar roles.' using errcode = '42501';
  end if;
  return query
  select r.id, r.nombre,
         exists (select 1 from public.rol_permisos rp where rp.rol_id = r.id and rp.alcance = 'locales_asignados')
  from public.roles r
  where r.empresa_id = p_empresa and r.activo
    and (privado.es_superadmin() or not exists (
      select 1 from public.rol_permisos rp
      where rp.rol_id = r.id and coalesce(privado.alcance_actual(rp.permiso_codigo, p_empresa) < rp.alcance, true)))
  order by r.nombre;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Invitar: devuelve {"resultado": "agregado"|"pendiente", "id": ...}.
-- -------------------------------------------------------------------------------------
create or replace function public.invitar_usuario(
  p_empresa uuid, p_email text, p_nombre text, p_rol uuid, p_locales uuid[] default '{}')
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_email   text := lower(trim(p_email));
  v_usuario uuid;
  v_m       uuid;
  v_inv     uuid;
begin
  if not privado.tiene_permiso('usuarios.invitar', p_empresa) then
    raise exception 'No tenés permiso para invitar usuarios.' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'Escribí un email válido.' using errcode = '22023';
  end if;
  perform privado.validar_rol_y_locales(p_empresa, p_rol, p_locales);

  select au.id into v_usuario from auth.users au where lower(au.email) = v_email;
  if v_usuario is not null then
    if exists (select 1 from public.membresias m where m.usuario_id = v_usuario and m.empresa_id = p_empresa) then
      raise exception 'Esa persona ya es parte de la empresa.' using errcode = '23505';
    end if;
    insert into public.membresias (usuario_id, empresa_id, rol_id) values (v_usuario, p_empresa, p_rol) returning id into v_m;
    insert into public.membresia_locales (membresia_id, local_id)
      select v_m, l from unnest(coalesce(p_locales, '{}')) l;
    if coalesce(trim(p_nombre), '') <> '' then
      update public.usuarios set nombre = left(trim(p_nombre), 80) where id = v_usuario and nombre = '';
    end if;
    perform privado.emitir_evento('usuario.agregado', 'membresias', v_m, p_empresa, jsonb_build_object('email', v_email));
    return jsonb_build_object('resultado', 'agregado', 'id', v_m);
  end if;

  insert into public.invitaciones (empresa_id, email, nombre, rol_id, locales)
  values (p_empresa, v_email, left(coalesce(trim(p_nombre), ''), 80), p_rol, coalesce(p_locales, '{}'))
  on conflict (empresa_id, email) where estado = 'pendiente'
  do update set nombre = excluded.nombre, rol_id = excluded.rol_id, locales = excluded.locales
  returning id into v_inv;
  perform privado.emitir_evento('usuario.invitado', 'invitaciones', v_inv, p_empresa, jsonb_build_object('email', v_email));
  return jsonb_build_object('resultado', 'pendiente', 'id', v_inv);
end;
$$;

-- La Edge Function marca cuándo mandó el mail (solo la clave de servicio).
create or replace function public.marcar_invitacion_enviada(p_invitacion uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.invitaciones set enviada_en = now() where id = p_invitacion and estado = 'pendiente';
$$;

create or replace function public.cancelar_invitacion(p_invitacion uuid, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.invitaciones;
begin
  select * into v from public.invitaciones where id = p_invitacion;
  if v.id is null or not privado.tiene_permiso('usuarios.invitar', v.empresa_id) then
    raise exception 'No tenés permiso para cancelar esta invitación.' using errcode = '42501';
  end if;
  if v.estado <> 'pendiente' then
    raise exception 'La invitación ya no está pendiente.' using errcode = '22023';
  end if;
  update public.invitaciones set estado = 'cancelada', version = p_version where id = p_invitacion;
end;
$$;

-- Para reenviar el mail a quien todavía no entró nunca: devuelve su email (usuarios.invitar).
create or replace function public.email_para_reenviar(p_empresa uuid, p_usuario uuid)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text;
  v_ultimo timestamptz;
begin
  if not privado.tiene_permiso('usuarios.invitar', p_empresa) then
    raise exception 'No tenés permiso para invitar usuarios.' using errcode = '42501';
  end if;
  select au.email, au.last_sign_in_at into v_email, v_ultimo
  from public.membresias m join auth.users au on au.id = m.usuario_id
  where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo;
  if v_email is null then
    raise exception 'Esa persona no está activa en la empresa.' using errcode = '22023';
  end if;
  if v_ultimo is not null then
    raise exception 'Esa persona ya entró al sistema.' using errcode = '22023';
  end if;
  return v_email;
end;
$$;

-- Al crearse la cuenta (por el mail de invitación) se suma a las empresas que la invitaron.
create or replace function privado.aplicar_invitaciones()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.invitaciones;
  v_m uuid;
begin
  if new.email is null then
    return null;
  end if;
  for v in select * from public.invitaciones i where i.email = lower(new.email) and i.estado = 'pendiente' loop
    if exists (select 1 from public.membresias m where m.usuario_id = new.id and m.empresa_id = v.empresa_id) then
      continue;
    end if;
    if not exists (select 1 from public.roles r where r.id = v.rol_id and r.activo) then
      continue;
    end if;
    insert into public.membresias (usuario_id, empresa_id, rol_id) values (new.id, v.empresa_id, v.rol_id) returning id into v_m;
    insert into public.membresia_locales (membresia_id, local_id)
      select v_m, l from unnest(v.locales) l where exists (select 1 from public.locales x where x.id = l and x.empresa_id = v.empresa_id);
    update public.invitaciones set estado = 'aceptada', usuario_id = new.id, version = v.version where id = v.id;
    if v.nombre <> '' then
      update public.usuarios set nombre = v.nombre where id = new.id and nombre = '';
    end if;
  end loop;
  return null;
end;
$$;
create trigger invitaciones after insert on auth.users for each row execute function privado.aplicar_invitaciones();

-- -------------------------------------------------------------------------------------
-- Cambiar rol, locales y activo de una persona (RLS y validaciones de siempre).
-- -------------------------------------------------------------------------------------
create or replace function public.guardar_membresia(p_membresia uuid, p_rol uuid, p_locales uuid[], p_activo boolean, p_version integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v public.membresias;
begin
  select * into v from public.membresias where id = p_membresia;
  if v.id is null or not privado.tiene_permiso('usuarios.ver', v.empresa_id) then
    raise exception 'No encontramos a esa persona.' using errcode = '42501';
  end if;
  if v.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v.usuario_id = auth.uid() and (p_rol is distinct from v.rol_id or not p_activo) then
    raise exception 'No podés cambiar tu propio rol ni desactivarte.' using errcode = '42501';
  end if;
  if p_rol is distinct from v.rol_id then
    perform privado.validar_rol_y_locales(v.empresa_id, p_rol, p_locales);
  elsif exists (select 1 from unnest(coalesce(p_locales, '{}')) l
                where not exists (select 1 from public.locales x where x.id = l and x.empresa_id = v.empresa_id)) then
    raise exception 'Uno de los locales no es de la empresa.' using errcode = '22023';
  end if;
  if p_rol is distinct from v.rol_id or p_activo is distinct from v.activo then
    update public.membresias set rol_id = p_rol, activo = p_activo, version = p_version where id = p_membresia;
    if not found then
      raise exception 'No tenés permiso para cambiar a esta persona.' using errcode = '42501';
    end if;
  end if;
  if not (select coalesce(array_agg(local_id order by local_id), '{}') from public.membresia_locales where membresia_id = p_membresia)
         = (select coalesce(array_agg(distinct l order by l), '{}') from unnest(coalesce(p_locales, '{}')) l) then
    if not privado.tiene_permiso('usuarios.editar', v.empresa_id) then
      raise exception 'No tenés permiso para cambiar los locales.' using errcode = '42501';
    end if;
    delete from public.membresia_locales where membresia_id = p_membresia and local_id <> all (coalesce(p_locales, '{}'));
    insert into public.membresia_locales (membresia_id, local_id)
      select p_membresia, l from (select distinct l from unnest(coalesce(p_locales, '{}')) l) x
      where not exists (select 1 from public.membresia_locales ml where ml.membresia_id = p_membresia and ml.local_id = x.l);
  end if;
  return (select version from public.membresias where id = p_membresia);
end;
$$;

revoke all on function public.usuarios_empresa(uuid) from public, anon;
grant execute on function public.usuarios_empresa(uuid) to authenticated;
revoke all on function public.invitar_usuario(uuid, text, text, uuid, uuid[]) from public, anon;
grant execute on function public.invitar_usuario(uuid, text, text, uuid, uuid[]) to authenticated;
revoke all on function public.cancelar_invitacion(uuid, integer) from public, anon;
grant execute on function public.cancelar_invitacion(uuid, integer) to authenticated;
revoke all on function public.guardar_membresia(uuid, uuid, uuid[], boolean, integer) from public, anon;
grant execute on function public.guardar_membresia(uuid, uuid, uuid[], boolean, integer) to authenticated;
revoke all on function public.roles_asignables(uuid) from public, anon;
grant execute on function public.roles_asignables(uuid) to authenticated;
revoke all on function public.email_para_reenviar(uuid, uuid) from public, anon;
grant execute on function public.email_para_reenviar(uuid, uuid) to authenticated;
revoke all on function public.marcar_invitacion_enviada(uuid) from public, anon, authenticated;
grant execute on function public.marcar_invitacion_enviada(uuid) to service_role;
revoke all on function privado.validar_rol_y_locales(uuid, uuid, uuid[]) from public, anon, authenticated;
revoke all on function privado.aplicar_invitaciones() from public, anon, authenticated;
