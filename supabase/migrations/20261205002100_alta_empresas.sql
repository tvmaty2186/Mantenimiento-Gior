-- =====================================================================================
-- Alta de empresas desde el panel (ADR 034). Solo el superadministrador.
-- · public.empresas_gior: lista de todas las empresas (activas o no) con cuántas personas tienen
--   y quién las administra (o a quién se invitó a administrarlas).
-- · public.alta_empresa: crea la empresa con sus roles copiados de las plantillas, sin miembros.
--   El primer administrador se invita después con public.invitar_usuario (función "invitar"),
--   igual que a cualquier persona: si ya tiene cuenta queda sumado; si no, le llega el mail.
-- · Nombre, CUIT y activa se cambian con un update común (política empresas_editar).
-- =====================================================================================

create or replace function public.empresas_gior()
returns table (id uuid, nombre text, cuit text, activo boolean, creado_en timestamptz, personas integer,
               administradores text[], invitados text[], version integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.es_superadmin() then
    raise exception 'Solo el superadministrador puede ver todas las empresas.' using errcode = '42501';
  end if;
  return query
  select e.id, e.nombre, e.cuit, e.activo, e.creado_en,
         (select count(*)::int from public.membresias m where m.empresa_id = e.id and m.activo),
         coalesce((select array_agg(au.email::text order by au.email)
                   from public.membresias m
                   join public.roles r     on r.id = m.rol_id and r.nombre = 'Administrador'
                   join auth.users au      on au.id = m.usuario_id
                   where m.empresa_id = e.id and m.activo), '{}'),
         coalesce((select array_agg(i.email order by i.email)
                   from public.invitaciones i
                   join public.roles r on r.id = i.rol_id and r.nombre = 'Administrador'
                   where i.empresa_id = e.id and i.estado = 'pendiente'), '{}'),
         e.version
  from public.empresas e
  order by e.activo desc, lower(e.nombre);
end;
$$;

-- Devuelve {"empresa": id, "rol_administrador": id}.
create or replace function public.alta_empresa(p_nombre text, p_cuit text default null)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_nombre  text := trim(coalesce(p_nombre, ''));
  v_cuit    text := nullif(trim(coalesce(p_cuit, '')), '');
  v_empresa uuid;
  v_admin   uuid;
begin
  if not privado.es_superadmin() then
    raise exception 'Solo el superadministrador puede crear empresas.' using errcode = '42501';
  end if;
  if length(v_nombre) not between 1 and 120 then
    raise exception 'Escribí el nombre (hasta 120 letras).' using errcode = '22023';
  end if;
  if v_cuit is not null and v_cuit !~ '^\d{2}-?\d{8}-?\d$' then
    raise exception 'El CUIT tiene 11 números (ej. 30-12345678-9).' using errcode = '22023';
  end if;
  if exists (select 1 from public.empresas e where lower(e.nombre) = lower(v_nombre)) then
    raise exception 'Ya hay una empresa con ese nombre.' using errcode = '23505';
  end if;

  insert into public.empresas (nombre, cuit) values (v_nombre, v_cuit) returning id into v_empresa;

  insert into public.roles (empresa_id, nombre, descripcion, es_plantilla, plantilla_origen_id)
  select v_empresa, r.nombre, r.descripcion, false, r.id
  from public.roles r where r.es_plantilla and r.activo;

  insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
  select nuevo.id, rp.permiso_codigo, rp.alcance
  from public.roles nuevo
  join public.rol_permisos rp on rp.rol_id = nuevo.plantilla_origen_id
  where nuevo.empresa_id = v_empresa;

  select r.id into v_admin from public.roles r where r.empresa_id = v_empresa and r.nombre = 'Administrador';
  if v_admin is null then
    raise exception 'Falta la plantilla de rol "Administrador".';
  end if;

  perform privado.emitir_evento('empresa.creada', 'empresas', v_empresa, v_empresa, jsonb_build_object('nombre', v_nombre));
  return jsonb_build_object('empresa', v_empresa, 'rol_administrador', v_admin);
end;
$$;

revoke all on function public.empresas_gior() from public, anon;
revoke all on function public.alta_empresa(text, text) from public, anon;
grant execute on function public.empresas_gior() to authenticated;
grant execute on function public.alta_empresa(text, text) to authenticated;
