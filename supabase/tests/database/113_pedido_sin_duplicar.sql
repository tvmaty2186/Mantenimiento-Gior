begin;
\ir ../helpers/comunes.psql
select plan(12);

-- ADR 192: el mismo pedido de la app, mandado dos veces, entra una sola.
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('otro@a.test') as otro \gset
select pruebas.crear_usuario('ajeno@b.test') as ajeno \gset
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'ajeno') as emp_b \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')), (:'otro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;
insert into public.tareas_diarias (empresa_id, usuario_id, fecha, lugar, descripcion)
values (:'emp_a', :'tecnico', (now() at time zone 'America/Argentina/Buenos_Aires')::date, 'Depósito', 'Cambio de cuerito') returning id as tarea \gset

select gen_random_uuid() as op1, gen_random_uuid() as op2, gen_random_uuid() as op3, gen_random_uuid() as op4 \gset
\set items '[{"descripcion":"Cemento","cantidad":2,"unidad":"kg"}]'

select pruebas.como(:'tecnico');
set local role authenticated;
select public.pedir_materiales(:'op1', :'emp_a', 'insumo', null, null, false, 'Para el baño', :'items') as s1 \gset
select is(public.pedir_materiales(:'op1', :'emp_a', 'insumo', null, null, false, 'Para el baño', :'items'), :'s1'::uuid,
  'Mandado otra vez: contesta con el mismo pedido');
reset role;
select is((select count(*)::int from public.solicitudes where empresa_id = :'emp_a'), 1, 'Quedó un solo pedido');
select is((select count(*)::int from public.solicitud_items where solicitud_id = :'s1'), 1, 'Con sus renglones una sola vez');
select is((select solicitante_id from public.solicitudes where id = :'s1'), :'tecnico'::uuid, 'A nombre de quien lo pidió');

set local role authenticated;
select isnt(public.pedir_materiales(:'op2', :'emp_a', 'insumo', null, null, false, 'Para el baño', :'items'), :'s1'::uuid,
  'Otro pedido igual, hecho a propósito, entra aparte');

-- Rechazado: no queda anotado y se puede volver a mandar corregido.
select throws_ok(format($$select public.pedir_materiales(%L, %L, 'insumo', null, null, false, null, '[]')$$, :'op3', :'emp_a'), '22023');
select lives_ok(format($$select public.pedir_materiales(%L, %L, 'insumo', null, null, false, null, %L)$$, :'op3', :'emp_a', :'items'),
  'Después de un rechazo, el mismo pedido corregido entra');

-- Desde una tarea del informe diario.
select public.pedir_materiales(:'op4', :'emp_a', 'insumo', null, :'tarea', false, null, :'items') as s4 \gset
select is(public.pedir_materiales(:'op4', :'emp_a', 'insumo', null, :'tarea', false, null, :'items'), :'s4'::uuid,
  'Desde una tarea: tampoco se duplica');
reset role;
select is((select count(*)::int from public.solicitudes where empresa_id = :'emp_a'), 4, 'En total, los cuatro pedidos distintos');

-- El número de otra persona no sirve para ver ni crear.
select pruebas.como(:'otro');
set local role authenticated;
select throws_ok(format($$select public.pedir_materiales(%L, %L, 'insumo', null, null, false, null, %L)$$, :'op1', :'emp_a', :'items'), '42501');
reset role;
select pruebas.como(:'ajeno');
set local role authenticated;
select throws_ok(format($$select public.pedir_materiales(gen_random_uuid(), %L, 'insumo', null, null, false, null, %L)$$, :'emp_a', :'items'), '42501');
reset role;
select is(has_function_privilege('anon', 'public.pedir_materiales(uuid, uuid, public.categoria_solicitud, uuid, uuid, boolean, text, jsonb)', 'execute'),
  false, 'Sin ingresar no se puede pedir');

select * from finish();
rollback;
