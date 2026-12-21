begin;
\ir ../helpers/comunes.psql
select plan(8);

-- ADR 151: el pedido hecho desde una tarea propia queda unido a esa tarea.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select privado.hoy_ar() as hoy \gset
select (privado.hoy_ar() - 1) as ayer \gset

-- Tarea de ayer, cargada por el técnico.
select pruebas.como(:'tec');
set local role authenticated;
insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion)
  values (:'emp_a', :'ayer', 'Taller', 'Arreglé la puerta de la cámara') returning id as tarea \gset
select public.crear_solicitud_de_tarea(:'emp_a', :'tarea', 'insumo', true, 'Taller: la puerta',
  '[{"descripcion":"Burlete","cantidad":5}]') as sol \gset
select is((select tarea_id from public.solicitudes where id = :'sol'), :'tarea'::uuid, 'La solicitud queda unida a la tarea');
select is((select solicitante_id from public.solicitudes where id = :'sol'), :'tec'::uuid, 'La pide el técnico');
select is((select urgente from public.solicitudes where id = :'sol'), true, 'Con lo que eligió');

-- En el informe de AYER (el día de la tarea) aparece, aunque se pidió hoy.
select public.informe_diario(:'emp_a', :'tec', :'ayer') as inf \gset
select is((:'inf'::jsonb -> 'solicitudes' -> 0 ->> 'tarea'), 'Arreglé la puerta de la cámara', 'El informe del día de la tarea la muestra con la tarea');
select is((:'inf'::jsonb -> 'solicitudes' -> 0 ->> 'tarea_id'), :'tarea', 'Y el id de la tarea');
reset role;

-- Otro técnico no puede colgar pedidos de una tarea ajena.
select pruebas.como(:'tec2');
set local role authenticated;
select throws_ok(
  format($$ select public.crear_solicitud_de_tarea(%L, %L, 'insumo', false, null, '[{"descripcion":"x","cantidad":1}]') $$, :'emp_a', :'tarea'),
  '42501', 'Esa tarea no es tuya.', 'Una tarea de otro no sirve');
select is((select count(*)::int from public.solicitudes where solicitante_id = :'tec2'), 0, 'Y no queda ningún pedido');
reset role;

-- Si el técnico borra la tarea, la solicitud sigue (sin tarea).
select pruebas.como(:'tec');
set local role authenticated;
delete from public.tareas_diarias where id = :'tarea';
reset role;
select is((select tarea_id from public.solicitudes where id = :'sol'), null, 'Al borrar la tarea, la solicitud sigue sin tarea');

select * from finish();
rollback;
