-- Generado desde packages/shared/src/permisos.ts — no editar a mano.
-- Comando: pnpm --filter @gior/shared gen:sql-permisos

insert into public.permisos (codigo, modulo, descripcion, alcances) values
  ('locales.ver', 'locales', 'Ver locales', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('locales.crear', 'locales', 'Crear locales', array['empresa']::public.alcance_permiso[]),
  ('locales.editar', 'locales', 'Editar locales', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('locales.validar_ubicacion', 'locales', 'Validar ubicación de locales', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('equipos.ver', 'equipos', 'Ver equipos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('equipos.crear', 'equipos', 'Crear equipos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('equipos.editar', 'equipos', 'Editar equipos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('equipos.trasladar', 'equipos', 'Trasladar equipos entre locales', array['empresa']::public.alcance_permiso[]),
  ('usuarios.ver', 'usuarios', 'Ver usuarios', array['empresa']::public.alcance_permiso[]),
  ('usuarios.invitar', 'usuarios', 'Invitar usuarios', array['empresa']::public.alcance_permiso[]),
  ('usuarios.editar', 'usuarios', 'Editar usuarios y su rol', array['empresa']::public.alcance_permiso[]),
  ('usuarios.desactivar', 'usuarios', 'Desactivar usuarios', array['empresa']::public.alcance_permiso[]),
  ('roles.ver', 'roles', 'Ver roles y permisos', array['empresa']::public.alcance_permiso[]),
  ('roles.administrar', 'roles', 'Crear y editar roles y permisos', array['empresa']::public.alcance_permiso[]),
  ('formularios.ver', 'formularios', 'Ver formularios', array['empresa']::public.alcance_permiso[]),
  ('formularios.editar', 'formularios', 'Crear y editar formularios', array['empresa']::public.alcance_permiso[]),
  ('formularios.publicar', 'formularios', 'Publicar formularios', array['empresa']::public.alcance_permiso[]),
  ('ordenes.ver', 'ordenes', 'Ver órdenes de trabajo', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('ordenes.crear', 'ordenes', 'Crear órdenes de trabajo', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('ordenes.asignar', 'ordenes', 'Asignar técnicos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('ordenes.ejecutar', 'ordenes', 'Ejecutar órdenes de trabajo', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('ordenes.validar', 'ordenes', 'Validar órdenes terminadas', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('recorridas.iniciar', 'ordenes', 'Iniciar recorridas de local', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('proveedores.administrar', 'proveedores', 'Cargar y habilitar proveedores', array['empresa']::public.alcance_permiso[]),
  ('proveedores.asignar', 'proveedores', 'Asignar proveedores a una OT', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('planes.ver', 'planes', 'Ver planes preventivos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('planes.administrar', 'planes', 'Crear y editar planes preventivos', array['empresa']::public.alcance_permiso[]),
  ('tickets.ver', 'tickets', 'Ver tickets', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('tickets.crear', 'tickets', 'Crear tickets', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('tickets.gestionar', 'tickets', 'Gestionar tickets', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('tickets.firmar_conformidad', 'tickets', 'Firmar conformidad', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('agenda.ver', 'agenda', 'Ver agenda', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('agenda.editar', 'agenda', 'Editar agenda', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('tecnicos.ver', 'tecnicos', 'Ver técnicos', array['empresa']::public.alcance_permiso[]),
  ('tecnicos.administrar', 'tecnicos', 'Editar especialidades y locales', array['empresa']::public.alcance_permiso[]),
  ('tecnicos.consultar_ubicacion', 'tecnicos', 'Consultar ubicación de técnicos', array['empresa']::public.alcance_permiso[]),
  ('visitas.auditar', 'tecnicos', 'Auditar visitas y ubicaciones', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('informe_diario.cargar', 'tecnicos', 'Cargar tareas en su informe diario', array['propio']::public.alcance_permiso[]),
  ('informe_diario.ver', 'tecnicos', 'Ver informes diarios de los técnicos', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('cuadrillas.gestionar', 'tecnicos', 'Armar y cambiar cuadrillas de técnicos', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('cuadrillas.ver_en_vivo', 'tecnicos', 'Ver dónde está cada cuadrilla ahora', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('vehiculos.administrar', 'tecnicos', 'Cargar y editar vehículos', array['empresa']::public.alcance_permiso[]),
  ('turnos.ver', 'turnos', 'Ver turnos y guardias', array['empresa', 'propio']::public.alcance_permiso[]),
  ('turnos.editar', 'turnos', 'Cargar turnos y guardias', array['empresa']::public.alcance_permiso[]),
  ('solicitudes.ver', 'solicitudes', 'Ver solicitudes', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('solicitudes.crear', 'solicitudes', 'Crear solicitudes', array['empresa', 'locales_asignados', 'propio']::public.alcance_permiso[]),
  ('solicitudes.aprobar', 'solicitudes', 'Aprobar solicitudes', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('solicitudes.gestionar_area', 'solicitudes', 'Gestionar solicitudes de su área', array['empresa']::public.alcance_permiso[]),
  ('stock.ver', 'stock', 'Ver stock', array['empresa']::public.alcance_permiso[]),
  ('stock.mover', 'stock', 'Registrar movimientos de stock', array['empresa']::public.alcance_permiso[]),
  ('stock.ajustar', 'stock', 'Ajustar stock e inventarios', array['empresa']::public.alcance_permiso[]),
  ('articulos.administrar', 'stock', 'Administrar artículos', array['empresa']::public.alcance_permiso[]),
  ('herramientas.ver', 'herramientas', 'Ver herramientas', array['empresa', 'propio']::public.alcance_permiso[]),
  ('herramientas.administrar', 'herramientas', 'Administrar herramientas y préstamos', array['empresa']::public.alcance_permiso[]),
  ('herramientas.auditar', 'herramientas', 'Enviar auditorías de herramientas', array['empresa']::public.alcance_permiso[]),
  ('entregas.ver', 'entregas', 'Ver entregas', array['empresa', 'propio']::public.alcance_permiso[]),
  ('entregas.registrar', 'entregas', 'Registrar entregas y devoluciones', array['empresa']::public.alcance_permiso[]),
  ('documentos.ver', 'documentos', 'Ver documentos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('documentos.subir', 'documentos', 'Subir documentos', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('documentos.administrar', 'documentos', 'Administrar documentos', array['empresa']::public.alcance_permiso[]),
  ('reportes.ver', 'reportes', 'Ver reportes', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('reportes.exportar', 'reportes', 'Exportar reportes', array['empresa', 'locales_asignados']::public.alcance_permiso[]),
  ('auditoria.ver', 'auditoria', 'Ver auditoría', array['empresa']::public.alcance_permiso[]),
  ('configuracion.administrar', 'configuracion', 'Administrar configuración', array['empresa']::public.alcance_permiso[])
on conflict (codigo) do update
  set modulo = excluded.modulo, descripcion = excluded.descripcion, alcances = excluded.alcances;

-- Permisos que ya no existen en el catálogo.
delete from public.rol_permisos where permiso_codigo not in ('locales.ver', 'locales.crear', 'locales.editar', 'locales.validar_ubicacion', 'equipos.ver', 'equipos.crear', 'equipos.editar', 'equipos.trasladar', 'usuarios.ver', 'usuarios.invitar', 'usuarios.editar', 'usuarios.desactivar', 'roles.ver', 'roles.administrar', 'formularios.ver', 'formularios.editar', 'formularios.publicar', 'ordenes.ver', 'ordenes.crear', 'ordenes.asignar', 'ordenes.ejecutar', 'ordenes.validar', 'recorridas.iniciar', 'proveedores.administrar', 'proveedores.asignar', 'planes.ver', 'planes.administrar', 'tickets.ver', 'tickets.crear', 'tickets.gestionar', 'tickets.firmar_conformidad', 'agenda.ver', 'agenda.editar', 'tecnicos.ver', 'tecnicos.administrar', 'tecnicos.consultar_ubicacion', 'visitas.auditar', 'informe_diario.cargar', 'informe_diario.ver', 'cuadrillas.gestionar', 'cuadrillas.ver_en_vivo', 'vehiculos.administrar', 'turnos.ver', 'turnos.editar', 'solicitudes.ver', 'solicitudes.crear', 'solicitudes.aprobar', 'solicitudes.gestionar_area', 'stock.ver', 'stock.mover', 'stock.ajustar', 'articulos.administrar', 'herramientas.ver', 'herramientas.administrar', 'herramientas.auditar', 'entregas.ver', 'entregas.registrar', 'documentos.ver', 'documentos.subir', 'documentos.administrar', 'reportes.ver', 'reportes.exportar', 'auditoria.ver', 'configuracion.administrar');
delete from public.permisos where codigo not in ('locales.ver', 'locales.crear', 'locales.editar', 'locales.validar_ubicacion', 'equipos.ver', 'equipos.crear', 'equipos.editar', 'equipos.trasladar', 'usuarios.ver', 'usuarios.invitar', 'usuarios.editar', 'usuarios.desactivar', 'roles.ver', 'roles.administrar', 'formularios.ver', 'formularios.editar', 'formularios.publicar', 'ordenes.ver', 'ordenes.crear', 'ordenes.asignar', 'ordenes.ejecutar', 'ordenes.validar', 'recorridas.iniciar', 'proveedores.administrar', 'proveedores.asignar', 'planes.ver', 'planes.administrar', 'tickets.ver', 'tickets.crear', 'tickets.gestionar', 'tickets.firmar_conformidad', 'agenda.ver', 'agenda.editar', 'tecnicos.ver', 'tecnicos.administrar', 'tecnicos.consultar_ubicacion', 'visitas.auditar', 'informe_diario.cargar', 'informe_diario.ver', 'cuadrillas.gestionar', 'cuadrillas.ver_en_vivo', 'vehiculos.administrar', 'turnos.ver', 'turnos.editar', 'solicitudes.ver', 'solicitudes.crear', 'solicitudes.aprobar', 'solicitudes.gestionar_area', 'stock.ver', 'stock.mover', 'stock.ajustar', 'articulos.administrar', 'herramientas.ver', 'herramientas.administrar', 'herramientas.auditar', 'entregas.ver', 'entregas.registrar', 'documentos.ver', 'documentos.subir', 'documentos.administrar', 'reportes.ver', 'reportes.exportar', 'auditoria.ver', 'configuracion.administrar');

-- Alcances asignados que dejaron de estar permitidos.
delete from public.rol_permisos rp using public.permisos p
  where p.codigo = rp.permiso_codigo and not (rp.alcance = any (p.alcances));
