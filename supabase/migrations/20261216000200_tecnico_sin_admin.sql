-- Informe de prueba (16/12): "El admin aparece como técnico" en Técnicos, Asignar y Seguimiento GPS.
-- Técnico = miembro activo con un rol que ejecuta OTs y que NO administra roles (el Administrador tiene todos
-- los permisos, pero no es técnico). Afecta listas de técnicos, asignación, turnos y despacho (ADR 105).
create or replace function privado.es_tecnico(p_usuario uuid, p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles r         on r.id = m.rol_id and r.activo
    join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = 'ordenes.ejecutar'
    where m.usuario_id = p_usuario and m.empresa_id = p_empresa and m.activo
      and not exists (select 1 from public.rol_permisos ra
                      where ra.rol_id = r.id and ra.permiso_codigo = 'roles.administrar'));
$$;
