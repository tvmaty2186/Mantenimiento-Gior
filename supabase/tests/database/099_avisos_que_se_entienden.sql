-- Avisos que se entienden sin abrirlos (ADR 161): el título dice el trabajo; abajo dónde y cuándo, y el código al final.
begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 81, :'palermo', 'Sin hora', 'ticket', 'nueva', '2026-12-21 00:00-03') returning id as ot_sin \gset
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 82, :'palermo', 'Con hora', 'ticket', 'nueva', '2026-12-21 14:30-03') returning id as ot_con \gset
set local session_replication_role = origin;

update public.locales set direccion = 'Honduras 4800' where id = :'palermo';
update public.ordenes_trabajo set atencion = 'inmediata', titulo = 'No enfría la cámara' where id = :'ot_sin';
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot_sin', :'tec', true);
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot_con', :'tec', true);

select is((select tipo || '/' || titulo from public.notificaciones where entidad_id = :'ot_sin'), 'ot.asignada_urgente/Urgente: No enfría la cámara', 'La urgencia dice qué pasa');
select is((select cuerpo from public.notificaciones where entidad_id = :'ot_sin'), 'Palermo, Honduras 4800 · OT-000081', 'Y dónde');
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot_con'),
  'Trabajo nuevo: Con hora/Palermo, Honduras 4800 · 21/12 a las 14:30 · OT-000082', 'Trabajo nuevo: qué, dónde y cuándo');

select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'cancelada' where id = :'ot_sin';
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot_sin' and tipo = 'ot.cancelada'),
  'Se canceló: No enfría la cámara/Palermo · OT-000081', 'Cancelada: dice cuál');

-- Pedidos: lo que está para retirar va aparte de los otros cambios.
insert into public.solicitudes (empresa_id, numero, categoria, solicitante_id, para_usuario_id, estado) values (:'emp_a', 9, 'repuesto', :'admin_a', :'tec', 'para_retirar') returning id as sol \gset
insert into public.solicitud_items (empresa_id, solicitud_id, orden, descripcion, unidad, cantidad) values (:'emp_a', :'sol', 1, 'Burlete', 'u', 2);
select privado.avisos_solicitud(s, null) from public.solicitudes s where id = :'sol';
select is((select titulo || '/' || cuerpo from public.notificaciones where tipo = 'solicitud.retirar'), 'Está listo para retirar el pedido para tec/2 u Burlete · SOL-000009', 'Dice qué hay para retirar');
set local session_replication_role = replica;
update public.solicitudes set estado = 'rechazada' where id = :'sol';
set local session_replication_role = origin;
select privado.avisos_solicitud(s, 'Todavía tenés') from public.solicitudes s where id = :'sol';
select is((select titulo || '/' || cuerpo from public.notificaciones where tipo = 'solicitud.estado' and usuario_id = :'tec'), 'Rechazaron tu pedido/Todavía tenés · SOL-000009', 'Rechazado: por qué');
select is((select count(*)::int from public.notificaciones where entidad_id = :'sol' and usuario_id = :'tec'), 1, 'Un solo aviso por cambio: el de retirar le llega con la entrega');

select privado.notificar(:'emp_a', :'tec', 'ot.vencida', repeat('a', 120), null, null, null, null);
select is((select titulo from public.notificaciones where tipo = 'ot.vencida'), repeat('a', 79) || '…', 'Un título largo muestra que sigue');
select privado.notificar(:'emp_a', :'tec', 'ot.devuelta', repeat('b', 80), null, null, null, null);
select is((select titulo from public.notificaciones where tipo = 'ot.devuelta'), repeat('b', 80), 'Uno de 80 entra entero');

select * from finish();
rollback;
