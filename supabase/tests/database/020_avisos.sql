begin;
\ir ../helpers/comunes.psql
select plan(22);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('gerente@a.test') as gerente \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'gerente', :'emp_a', pruebas.rol(:'emp_a', 'Administrador'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
reset role;

select is((select alcance::text from public.rol_permisos
           where rol_id = pruebas.rol(:'emp_a', 'Encargado de local') and permiso_codigo = 'ordenes.ver'),
  'locales_asignados', 'El encargado ve las OTs de sus locales');

-- OT nueva en Palermo: le llega al encargado; a la gerencia (toda la empresa) no, salvo que lo active.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Pérdida en la cocina', null, 'media', null, null, null, null, null) as ot1 \gset
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and usuario_id = :'encargado' and tipo = 'local.ot_nueva'), 1,
  'OT nueva: avisa al encargado del local');
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and usuario_id in (:'admin_a', :'gerente')), 0,
  'Ni a quien la creó ni a la gerencia (no lo activó)');

select pruebas.como(:'gerente');
set local role authenticated;
select public.guardar_preferencias_avisos(:'emp_a', '{"local.ot_nueva": true, "local.urgencia": true}');
select is((select count(*)::int from public.preferencias_avisos), 2, 'La gerencia elige sus avisos');
reset role;
select pruebas.como(:'encargado');
set local role authenticated;
select public.guardar_preferencias_avisos(:'emp_a', '{"local.ot_nueva": false}');
select is((select count(*)::int from public.preferencias_avisos), 1, 'Cada uno ve solo sus elecciones');
select throws_ok(
  format($$ insert into public.preferencias_avisos (empresa_id, usuario_id, tipo, activo) values (%L, %L, 'local.ot_nueva', false) $$, :'emp_a', :'gerente'),
  '42501', null, 'No se eligen los avisos de otra persona');
select throws_ok(
  format($$ select public.guardar_preferencias_avisos(%L, '{"local.ot_nueva": "si"}') $$, :'emp_a'),
  '22023', null, 'Solo sí o no');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Canilla rota', null, 'media', null, null, null, null, null) as ot2 \gset
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Se inunda el baño', null, 'urgente', null, null, null, null, null, 'inmediata') as ot3 \gset
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot2' and usuario_id = :'gerente' and tipo = 'local.ot_nueva'), 1,
  'La gerencia que lo activó recibe "OT nueva"');
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot2' and usuario_id = :'encargado'), 0,
  'El encargado que lo desactivó no lo recibe');
select is((select titulo from public.notificaciones where entidad_id = :'ot3' and usuario_id = :'encargado'),
  'Urgencia en Palermo: OT-' || lpad((select numero::text from public.ordenes_trabajo where id = :'ot3'), 6, '0'),
  'Urgencia en el local: le llega al encargado');

-- Técnico asignado: aviso al técnico y al encargado. El técnico la empieza y termina.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.asignar_tecnicos_ot(:'ot1', array[:'tecnico']::uuid[], :'tecnico', 1);
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and usuario_id = :'encargado' and tipo = 'local.tecnico'), 1,
  'El encargado sabe qué técnico va');
select pruebas.como(:'tecnico');
set local role authenticated;
select public.cambiar_estado_ot(:'ot1', 'en_curso', null, 2);
select public.cambiar_estado_ot(:'ot1', 'finalizada', null, 3);
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and usuario_id = :'encargado' and tipo = 'local.ot_estado'), 2,
  'El encargado sabe cuándo empieza y termina');
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and tipo = 'ot.finalizada' and usuario_id in (:'admin_a', :'gerente')), 2,
  'Quien valida recibe "para validar"');
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'ot1', 'devuelta', 'Falta la foto', 4);
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and usuario_id = :'tecnico' and tipo = 'ot.devuelta'), 1,
  'Al técnico le avisan que se la devolvieron');

-- Tickets: nuevo a quien gestiona; estado y mensajes al encargado que lo pidió.
select pruebas.como(:'encargado');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo, urgencia) values (:'emp_a', :'palermo', 'Pierde el lavavajillas', 'alta')
  returning id as tk \gset
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'tk' and tipo = 'ticket.nuevo' and usuario_id in (:'admin_a', :'gerente')), 2,
  'Ticket nuevo: avisa a quien gestiona');
select is((select count(*)::int from public.notificaciones where entidad_id = :'tk' and usuario_id = :'encargado'), 0,
  'No se avisa a quien hizo la acción');
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ticket(:'tk', 'en_revision', null, 1);
insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (:'emp_a', :'tk', 'Mañana va un técnico');
reset role;
select is((select string_agg(tipo, ',' order by tipo) from public.notificaciones where entidad_id = :'tk' and usuario_id = :'encargado'),
  'ticket.estado,ticket.mensaje', 'El encargado recibe el cambio de estado y la respuesta');

-- Stock: aviso al pañol una sola vez al quedar bajo el mínimo.
select pruebas.como(:'panol');
set local role authenticated;
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad, stock_minimo)
  values (:'emp_a', 'BUR-01', 'Burlete', 'repuesto', 'm', 5) returning id as burlete \gset
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as central \gset
select public.mover_stock(:'emp_a', 'ingreso', :'burlete', :'central', 6, null, 'Compra');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.mover_stock(:'emp_a', 'egreso', :'burlete', :'central', 2, null, 'Uso');
select public.mover_stock(:'emp_a', 'egreso', :'burlete', :'central', 1, null, 'Uso');
reset role;
select is((select count(*)::int from public.notificaciones where tipo = 'stock.bajo_minimo' and usuario_id = :'panol'), 1,
  'Stock bajo el mínimo: el pañol recibe un solo aviso');
select is((select cuerpo from public.notificaciones where tipo = 'stock.bajo_minimo' and usuario_id = :'panol'),
  'Quedan 4 m (mínimo 5).', 'El aviso dice cuánto queda');

-- Documentos por vencer: a quien los administra y al encargado del local.
insert into public.documentos (empresa_id, local_id, nombre, categoria, vence_en, aviso_dias)
  values (:'emp_a', :'palermo', 'Habilitación Palermo', 'habilitacion', current_date + 10, 10) returning id as hab \gset
select is(privado.avisar_vencimientos(current_date), 1, 'Busca los documentos a avisar');
select is((select count(*)::int from public.notificaciones where entidad_id = :'hab' and usuario_id in (:'gerente', :'encargado')), 2,
  'Documento por vencer: avisa a administración y al encargado');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.preferencias_avisos), 0, 'Aislamiento: la empresa B no ve elecciones de A');
reset role;

select * from finish();
rollback;
