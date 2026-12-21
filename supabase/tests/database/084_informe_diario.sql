begin;
\ir ../helpers/comunes.psql
select plan(16);

-- ADR 144: informe diario del técnico (tareas propias + OT del día + llegadas), permisos y aislamiento.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_b', 'Otro') returning id as local_b \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

-- Una OT del técnico programada para hoy (armada a mano, sin los disparadores).
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 901, :'palermo', 'Freidora', 'manual', 'asignada', now()) returning id as ot \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec', true);
set local session_replication_role = origin;

select pruebas.como(:'tec');
set local role authenticated;
insert into public.tareas_diarias (empresa_id, fecha, local_id, descripcion)
  values (:'emp_a', privado.hoy_ar(), :'palermo', 'Cambié una lámpara del depósito') returning id as tarea \gset
select lives_ok(format($$ insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion)
  values (%L, privado.hoy_ar() - 1, ' Taller ', 'Ordené herramientas') $$, :'emp_a'),
  'Carga una tarea de ayer en un lugar escrito');
select is((select lugar from public.tareas_diarias where descripcion = 'Ordené herramientas'), 'Taller', 'El lugar queda sin espacios');
select throws_ok(format($$ insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion)
  values (%L, privado.hoy_ar() - 3, 'Taller', 'Vieja') $$, :'emp_a'),
  '42501', null, 'No carga días viejos');
select throws_ok(format($$ insert into public.tareas_diarias (empresa_id, fecha, descripcion)
  values (%L, privado.hoy_ar(), 'Sin lugar') $$, :'emp_a'),
  '23514', null, 'Tiene que decir dónde');
select throws_ok(format($$ insert into public.tareas_diarias (empresa_id, fecha, local_id, descripcion)
  values (%L, privado.hoy_ar(), %L, 'Local ajeno') $$, :'emp_a', :'local_b'),
  '22023', 'El local no es de la empresa.', 'El local tiene que ser de la empresa');
select throws_ok(format($$ insert into public.tareas_diarias (empresa_id, usuario_id, fecha, lugar, descripcion)
  values (%L, %L, privado.hoy_ar(), 'x', 'Por otro') $$, :'emp_a', :'tec2'),
  '42501', null, 'No carga tareas a nombre de otro');
update public.tareas_diarias set descripcion = 'Cambié dos lámparas del depósito', version = 1 where id = :'tarea';
select is((select version from public.tareas_diarias where id = :'tarea'), 2, 'Corrige su tarea');

select is(jsonb_array_length(public.informe_diario(:'emp_a', :'tec', privado.hoy_ar()) -> 'tareas'), 1, 'Su informe de hoy trae su tarea');
select is((public.informe_diario(:'emp_a', :'tec', privado.hoy_ar()) -> 'tareas' -> 0 ->> 'local'), 'Palermo', 'Con el nombre del local');
select is((public.informe_diario(:'emp_a', :'tec', privado.hoy_ar()) -> 'ordenes' -> 0 ->> 'titulo'), 'Freidora', 'Y la OT programada para hoy');
select is(jsonb_array_length(public.informe_diario_dias(:'emp_a', :'tec', privado.hoy_ar() - 7, privado.hoy_ar())), 2,
  'Días con algo: hoy y ayer');
select throws_ok(format($$ select public.informe_diario(%L, %L, privado.hoy_ar()) $$, :'emp_a', :'tec2'),
  '42501', 'No tenés permiso para ver este informe.', 'No ve el informe de otro técnico');
reset role;

select pruebas.como(:'tec2');
set local role authenticated;
select is((select count(*)::int from public.tareas_diarias), 0, 'Otro técnico no ve tareas ajenas');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select is(jsonb_array_length(public.informe_diario(:'emp_a', :'tec', privado.hoy_ar()) -> 'tareas'), 1, 'El administrador ve el informe');
select throws_ok(format($$ insert into public.tareas_diarias (empresa_id, usuario_id, fecha, lugar, descripcion)
  values (%L, %L, privado.hoy_ar(), 'x', 'Admin') $$, :'emp_a', :'tec'), '42501', null, 'El administrador no carga tareas a nombre del técnico');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.informe_diario(%L, %L, privado.hoy_ar()) $$, :'emp_a', :'tec'),
  '42501', null, 'Aislamiento: otra empresa no lo ve');
reset role;

select * from finish();
rollback;
