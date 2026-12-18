-- ADR 116: jerarquía de roles. Quien gestiona usuarios solo gestiona a personas de un rol MENOR que el suyo
-- y solo da roles menores que el suyo.
--
-- Un rol es menor que el de quien está conectado si:
--   · no tiene ningún permiso que esa persona no tenga (regla de siempre: nadie da más de lo que tiene), y
--   · le falta al menos uno de los permisos de esa persona (o lo tiene con menos alcance): no es del mismo nivel.
-- Quien administra roles de toda la empresa (Administrador) y el superadministrador siguen como antes: pueden dar
-- su mismo rol y gestionar a otros administradores (que no quede la empresa sin administrador lo sigue cuidando la base).
--
-- Se aplica en: roles que se pueden dar, invitar, cambiar rol/locales/activo, cancelar invitaciones,
-- enlace o contraseña nueva, y legajo de otra persona. Las plantillas no cambian: a qué rol se le dan los permisos
-- de usuarios lo decide cada empresa (en Gior, al Coordinador).

create or replace function privado.rol_menor(p_rol uuid, p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.es_superadmin()
      or (
        -- Nada que yo no tenga.
        not exists (select 1 from public.rol_permisos rp
                    where rp.rol_id = p_rol
                      and coalesce(privado.alcance_actual(rp.permiso_codigo, p_empresa) < rp.alcance, true))
        and (
          -- El administrador de la empresa puede dar su mismo rol.
          coalesce(privado.alcance_actual('roles.administrar', p_empresa) = 'empresa', false)
          -- Los demás: tiene que faltarle algo de lo mío.
          or exists (select 1 from public.permisos p
                     where privado.alcance_actual(p.codigo, p_empresa) is not null
                       and not exists (select 1 from public.rol_permisos rp
                                       where rp.rol_id = p_rol and rp.permiso_codigo = p.codigo
                                         and rp.alcance >= privado.alcance_actual(p.codigo, p_empresa)))
        )
      );
$$;

-- ¿Puede quien está conectado gestionar a esta persona en esta empresa? (rol menor y no es superadministrador)
create or replace function privado.puede_gestionar_usuario(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membresias m join public.usuarios u on u.id = m.usuario_id
    where m.empresa_id = p_empresa and m.usuario_id = p_usuario
      and (privado.es_superadmin() or not u.es_superadmin)
      and privado.rol_menor(m.rol_id, p_empresa));
$$;

create or replace function privado.membresia_gestionable(p_membresia uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.membresias m
                 where m.id = p_membresia and privado.puede_gestionar_usuario(m.empresa_id, m.usuario_id));
$$;

-- Dar un rol: además de no dar más de lo que se tiene, tiene que ser menor.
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
    if not privado.rol_menor(p_rol, p_empresa) then
      raise exception 'No podés dar este rol: es de tu mismo nivel.' using errcode = '42501';
    end if;
  end if;
end;
$$;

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
  where r.empresa_id = p_empresa and r.activo and privado.rol_menor(r.id, p_empresa)
  order by r.nombre;
end;
$$;

-- Cambiar rol o activo de una membresía: solo de personas de rol menor (sirve para la función y para la tabla).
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
  if auth.uid() is not null and (new.rol_id is distinct from old.rol_id or new.activo is distinct from old.activo)
     and not privado.puede_gestionar_usuario(old.empresa_id, old.usuario_id) then
    raise exception 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Locales de una membresía: lo mismo.
drop policy membresia_locales_crear on public.membresia_locales;
drop policy membresia_locales_quitar on public.membresia_locales;
create policy membresia_locales_crear on public.membresia_locales for insert to authenticated
  with check (privado.tiene_permiso('usuarios.editar', privado.empresa_de_membresia(membresia_id))
              and privado.membresia_gestionable(membresia_id));
create policy membresia_locales_quitar on public.membresia_locales for delete to authenticated
  using (privado.tiene_permiso('usuarios.editar', privado.empresa_de_membresia(membresia_id))
         and privado.membresia_gestionable(membresia_id));

-- Cancelar una invitación: solo si el rol invitado es menor.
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
  if not privado.rol_menor(v.rol_id, v.empresa_id) then
    raise exception 'No podés cancelar esta invitación: el rol es de tu mismo nivel o mayor.' using errcode = '42501';
  end if;
  if v.estado <> 'pendiente' then
    raise exception 'La invitación ya no está pendiente.' using errcode = '22023';
  end if;
  update public.invitaciones set estado = 'cancelada', version = p_version where id = p_invitacion;
end;
$$;

-- Enlace para clave nueva y contraseña nueva (ADR 109 y 112): solo para personas de rol menor.
create or replace function public.email_para_reenviar(p_empresa uuid, p_usuario uuid)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if not privado.tiene_permiso('usuarios.invitar', p_empresa) then
    raise exception 'No tenés permiso para invitar usuarios.' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'Tu propia clave la cambiás desde Mi legajo.' using errcode = '42501';
  end if;
  select au.email into v_email
  from public.membresias m join auth.users au on au.id = m.usuario_id
  where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo;
  if v_email is null then
    raise exception 'Esa persona no está activa en la empresa.' using errcode = '22023';
  end if;
  if not privado.es_superadmin() then
    if not privado.puede_gestionar_usuario(p_empresa, p_usuario) then
      raise exception 'No podés pedir un enlace para esta persona: es de tu mismo nivel o de uno mayor.' using errcode = '42501';
    end if;
    if exists (select 1 from public.membresias m
               where m.usuario_id = p_usuario and m.empresa_id <> p_empresa and m.activo) then
      raise exception 'Esta persona también está en otra empresa: el enlace lo pide un superadministrador.' using errcode = '42501';
    end if;
  end if;
  return v_email;
end;
$$;

-- Legajo de otra persona: solo de rol menor. El propio, siempre.
create or replace function privado.puede_editar_legajo(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario)
     and ((p_usuario = auth.uid() and privado.es_miembro(p_empresa))
          or ((privado.tiene_permiso('usuarios.editar', p_empresa) or privado.tiene_permiso('usuarios.invitar', p_empresa))
              and privado.puede_gestionar_usuario(p_empresa, p_usuario)));
$$;

-- La lista de usuarios dice a quién puede gestionar quien la mira.
drop function public.usuarios_empresa(uuid);
create function public.usuarios_empresa(p_empresa uuid)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text, rol_id uuid, rol_nombre text,
               locales uuid[], activo boolean, ultimo_ingreso timestamptz, version integer,
               nombre_usuario text, telefono text, gestionable boolean)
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
         m.activo and u.activo, au.last_sign_in_at, m.version, u.nombre_usuario, u.telefono,
         u.id <> auth.uid() and (privado.es_superadmin() or not u.es_superadmin) and privado.rol_menor(r.id, p_empresa)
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

-- guardar_membresia (sin security definer) llama a esta validación al cambiar el rol: faltaba el permiso para
-- ejecutarla y cambiar el rol de alguien desde el panel fallaba con "permission denied".
grant execute on function privado.validar_rol_y_locales(uuid, uuid, uuid[]) to authenticated;

revoke all on function privado.rol_menor(uuid, uuid) from public, anon;
revoke all on function privado.puede_gestionar_usuario(uuid, uuid) from public, anon;
revoke all on function privado.membresia_gestionable(uuid) from public, anon;
grant execute on function privado.rol_menor(uuid, uuid) to authenticated;
grant execute on function privado.puede_gestionar_usuario(uuid, uuid) to authenticated;
grant execute on function privado.membresia_gestionable(uuid) to authenticated;
