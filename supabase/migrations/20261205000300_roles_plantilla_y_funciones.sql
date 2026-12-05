-- =====================================================================================
-- Roles de ejemplo (plantillas globales, editables por cada empresa una vez copiadas)
-- y funciones públicas: crear_empresa, mis_permisos, guardar_permisos_rol.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Plantillas
-- -------------------------------------------------------------------------------------
insert into public.roles (empresa_id, nombre, descripcion, es_plantilla) values
  (null, 'Administrador',      'Acceso completo a la empresa', true),
  (null, 'Coordinador',        'Recibe tickets, crea y asigna órdenes, agenda y seguimiento', true),
  (null, 'Técnico',            'Ejecuta sus órdenes de trabajo y hace solicitudes', true),
  (null, 'Encargado de local', 'Crea tickets y firma conformidades de sus locales', true),
  (null, 'Pañol / Suministro', 'Stock, herramientas, préstamos y entregas', true),
  (null, 'Compras',            'Recibe solicitudes derivadas sin stock', true),
  (null, 'Solo lectura',       'Consulta información sin modificar', true);

-- Administrador: todo, con alcance empresa.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, p.codigo, 'empresa'
from public.roles r cross join public.permisos p
where r.es_plantilla and r.nombre = 'Administrador';

-- Solo lectura: todos los permisos de "ver" con alcance empresa.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, p.codigo, 'empresa'
from public.roles r cross join public.permisos p
where r.es_plantilla and r.nombre = 'Solo lectura'
  and p.codigo like '%.ver' and 'empresa' = any (p.alcances);

-- Resto de las plantillas.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values
  ('Coordinador', 'locales.ver', 'empresa'),
  ('Coordinador', 'equipos.ver', 'empresa'),
  ('Coordinador', 'usuarios.ver', 'empresa'),
  ('Coordinador', 'formularios.ver', 'empresa'),
  ('Coordinador', 'ordenes.ver', 'empresa'),
  ('Coordinador', 'ordenes.crear', 'empresa'),
  ('Coordinador', 'ordenes.asignar', 'empresa'),
  ('Coordinador', 'ordenes.validar', 'empresa'),
  ('Coordinador', 'planes.ver', 'empresa'),
  ('Coordinador', 'planes.administrar', 'empresa'),
  ('Coordinador', 'tickets.ver', 'empresa'),
  ('Coordinador', 'tickets.gestionar', 'empresa'),
  ('Coordinador', 'agenda.ver', 'empresa'),
  ('Coordinador', 'agenda.editar', 'empresa'),
  ('Coordinador', 'tecnicos.ver', 'empresa'),
  ('Coordinador', 'tecnicos.consultar_ubicacion', 'empresa'),
  ('Coordinador', 'visitas.auditar', 'empresa'),
  ('Coordinador', 'solicitudes.ver', 'empresa'),
  ('Coordinador', 'solicitudes.aprobar', 'empresa'),
  ('Coordinador', 'documentos.ver', 'empresa'),
  ('Coordinador', 'reportes.ver', 'empresa'),
  ('Coordinador', 'reportes.exportar', 'empresa'),

  ('Técnico', 'locales.ver', 'empresa'),
  ('Técnico', 'equipos.ver', 'empresa'),
  ('Técnico', 'formularios.ver', 'empresa'),
  ('Técnico', 'ordenes.ver', 'propio'),
  ('Técnico', 'ordenes.ejecutar', 'propio'),
  ('Técnico', 'agenda.ver', 'propio'),
  ('Técnico', 'solicitudes.ver', 'propio'),
  ('Técnico', 'solicitudes.crear', 'propio'),
  ('Técnico', 'herramientas.ver', 'propio'),
  ('Técnico', 'entregas.ver', 'propio'),

  ('Encargado de local', 'locales.ver', 'locales_asignados'),
  ('Encargado de local', 'equipos.ver', 'locales_asignados'),
  ('Encargado de local', 'tickets.ver', 'locales_asignados'),
  ('Encargado de local', 'tickets.crear', 'locales_asignados'),
  ('Encargado de local', 'tickets.firmar_conformidad', 'locales_asignados'),
  ('Encargado de local', 'documentos.ver', 'locales_asignados'),

  ('Pañol / Suministro', 'usuarios.ver', 'empresa'),
  ('Pañol / Suministro', 'tecnicos.ver', 'empresa'),
  ('Pañol / Suministro', 'solicitudes.ver', 'empresa'),
  ('Pañol / Suministro', 'solicitudes.gestionar_area', 'empresa'),
  ('Pañol / Suministro', 'stock.ver', 'empresa'),
  ('Pañol / Suministro', 'stock.mover', 'empresa'),
  ('Pañol / Suministro', 'stock.ajustar', 'empresa'),
  ('Pañol / Suministro', 'articulos.administrar', 'empresa'),
  ('Pañol / Suministro', 'herramientas.ver', 'empresa'),
  ('Pañol / Suministro', 'herramientas.administrar', 'empresa'),
  ('Pañol / Suministro', 'entregas.ver', 'empresa'),
  ('Pañol / Suministro', 'entregas.registrar', 'empresa'),

  ('Compras', 'solicitudes.ver', 'empresa'),
  ('Compras', 'solicitudes.gestionar_area', 'empresa'),
  ('Compras', 'stock.ver', 'empresa')
) as v (rol, permiso, alcance)
join public.roles r on r.es_plantilla and r.nombre = v.rol;

-- -------------------------------------------------------------------------------------
-- crear_empresa: solo superadministrador. Copia las plantillas de roles a la empresa y
-- asigna el primer administrador. Todo en una transacción.
-- -------------------------------------------------------------------------------------
create or replace function public.crear_empresa(
  p_nombre        text,
  p_admin_usuario uuid,
  p_cuit          text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
  v_admin   uuid;
begin
  if not privado.es_superadmin() then
    raise exception 'Solo el superadministrador puede crear empresas.' using errcode = '42501';
  end if;

  insert into public.empresas (nombre, cuit) values (p_nombre, p_cuit) returning id into v_empresa;

  insert into public.roles (empresa_id, nombre, descripcion, es_plantilla, plantilla_origen_id)
  select v_empresa, r.nombre, r.descripcion, false, r.id
  from public.roles r where r.es_plantilla and r.activo;

  insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
  select nuevo.id, rp.permiso_codigo, rp.alcance
  from public.roles nuevo
  join public.rol_permisos rp on rp.rol_id = nuevo.plantilla_origen_id
  where nuevo.empresa_id = v_empresa;

  select id into v_admin from public.roles
  where empresa_id = v_empresa and nombre = 'Administrador';
  if v_admin is null then
    raise exception 'Falta la plantilla de rol "Administrador".';
  end if;

  insert into public.membresias (usuario_id, empresa_id, rol_id) values (p_admin_usuario, v_empresa, v_admin);

  perform privado.emitir_evento('empresa.creada', 'empresas', v_empresa, v_empresa,
                                jsonb_build_object('nombre', p_nombre, 'administrador', p_admin_usuario));
  return v_empresa;
end;
$$;

-- -------------------------------------------------------------------------------------
-- mis_permisos: permisos efectivos del usuario actual en una empresa (para la interfaz).
-- -------------------------------------------------------------------------------------
create or replace function public.mis_permisos(p_empresa uuid)
returns table (permiso text, alcance public.alcance_permiso)
language sql stable security definer
set search_path = ''
as $$
  select p.codigo, privado.alcance_actual(p.codigo, p_empresa)
  from public.permisos p
  where auth.uid() is not null
    and privado.alcance_actual(p.codigo, p_empresa) is not null
  order by p.codigo;
$$;

-- -------------------------------------------------------------------------------------
-- guardar_permisos_rol: reemplaza la matriz de permisos de un rol en una sola operación
-- (lo usa la pantalla de matriz). Respeta RLS y las reglas de los triggers.
-- p_permisos: [{"permiso": "ordenes.ver", "alcance": "propio"}, ...]
-- -------------------------------------------------------------------------------------
create or replace function public.guardar_permisos_rol(p_rol uuid, p_permisos jsonb, p_version integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_version integer;
begin
  -- Bloqueo optimista sobre el rol (y marca el rol como modificado).
  update public.roles set version = p_version where id = p_rol returning version into v_version;
  if v_version is null then
    raise exception 'Rol inexistente o sin permiso para editarlo.' using errcode = '42501';
  end if;

  delete from public.rol_permisos rp
  where rp.rol_id = p_rol
    and not exists (select 1 from jsonb_array_elements(p_permisos) e where e ->> 'permiso' = rp.permiso_codigo);

  insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
  select p_rol, e ->> 'permiso', (e ->> 'alcance')::public.alcance_permiso
  from jsonb_array_elements(p_permisos) e
  on conflict (rol_id, permiso_codigo) do update set alcance = excluded.alcance
    where public.rol_permisos.alcance is distinct from excluded.alcance;

  perform privado.emitir_evento('rol.permisos_actualizados', 'roles', p_rol, privado.empresa_del_rol(p_rol),
                                jsonb_build_object('permisos', p_permisos));
  return v_version;
end;
$$;

revoke all on function public.crear_empresa(text, uuid, text) from public, anon;
revoke all on function public.mis_permisos(uuid) from public, anon;
revoke all on function public.guardar_permisos_rol(uuid, jsonb, integer) from public, anon;
grant execute on function public.crear_empresa(text, uuid, text) to authenticated;
grant execute on function public.mis_permisos(uuid) to authenticated;
grant execute on function public.guardar_permisos_rol(uuid, jsonb, integer) to authenticated;

-- Funciones internas usadas por las políticas: ejecutables por usuarios autenticados.
grant execute on all functions in schema privado to authenticated, service_role;
revoke execute on function privado.crear_particiones_mensuales(text, integer) from authenticated;
