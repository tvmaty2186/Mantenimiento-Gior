-- =====================================================================================
-- ADR 088 – Personal con todos sus roles: nuevas plantillas "Supervisor regional" y
-- "Administrativo", copiadas también a las empresas que ya existen. No hay tablas nuevas:
-- los locales de cada persona siguen en membresia_locales (uno o varios).
-- =====================================================================================

insert into public.roles (empresa_id, nombre, descripcion, es_plantilla) values
  (null, 'Supervisor regional', 'Sigue los pedidos, órdenes y reportes de varios locales a su cargo', true),
  (null, 'Administrativo',      'Consulta toda la información, carga pedidos y exporta reportes', true);

insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values
  ('Supervisor regional', 'locales.ver', 'locales_asignados'),
  ('Supervisor regional', 'equipos.ver', 'locales_asignados'),
  ('Supervisor regional', 'tickets.ver', 'locales_asignados'),
  ('Supervisor regional', 'tickets.crear', 'locales_asignados'),
  ('Supervisor regional', 'tickets.firmar_conformidad', 'locales_asignados'),
  ('Supervisor regional', 'documentos.ver', 'locales_asignados'),
  ('Supervisor regional', 'ordenes.ver', 'locales_asignados'),
  ('Supervisor regional', 'planes.ver', 'locales_asignados'),
  ('Supervisor regional', 'reportes.ver', 'locales_asignados'),

  ('Administrativo', 'tickets.crear', 'empresa'),
  ('Administrativo', 'solicitudes.crear', 'propio'),
  ('Administrativo', 'reportes.exportar', 'empresa')
) as v (rol, permiso, alcance)
join public.roles r on r.es_plantilla and r.nombre = v.rol;

-- Administrativo: además, todo lo que se puede "ver" con alcance empresa.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, p.codigo, 'empresa'
from public.roles r cross join public.permisos p
where r.es_plantilla and r.nombre = 'Administrativo'
  and p.codigo like '%.ver' and 'empresa' = any (p.alcances)
on conflict (rol_id, permiso_codigo) do nothing;

-- Descripciones con los nombres que usa el grupo.
update public.roles set descripcion = 'Encargado de sucursal: crea pedidos y firma conformidades de su local'
where nombre = 'Encargado de local' and descripcion = 'Crea tickets y firma conformidades de sus locales';
update public.roles set descripcion = 'Encargado de suministros: stock, herramientas, préstamos y entregas'
where nombre = 'Pañol / Suministro' and descripcion = 'Stock, herramientas, préstamos y entregas';

-- Copia a cada empresa que todavía no tenga un rol con ese nombre.
insert into public.roles (empresa_id, nombre, descripcion, es_plantilla, plantilla_origen_id)
select e.id, p.nombre, p.descripcion, false, p.id
from public.empresas e
join public.roles p on p.es_plantilla and p.nombre in ('Supervisor regional', 'Administrativo')
where not exists (select 1 from public.roles x where x.empresa_id = e.id and lower(x.nombre) = lower(p.nombre));

insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select nuevo.id, rp.permiso_codigo, rp.alcance
from public.roles nuevo
join public.roles p on p.id = nuevo.plantilla_origen_id and p.nombre in ('Supervisor regional', 'Administrativo')
join public.rol_permisos rp on rp.rol_id = p.id
where not nuevo.es_plantilla
  and not exists (select 1 from public.rol_permisos x where x.rol_id = nuevo.id);
