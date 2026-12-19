begin;
\ir ../helpers/comunes.psql
select plan(17);

-- ADR 118: varios tickets del mismo local en una sola OT.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Pintura') returning id as pintura \gset
insert into public.equipos (empresa_id, local_id, nombre, codigo) values (:'emp_a', :'palermo', 'Freidora', 'EQ-1')
  returning id as freidora \gset
insert into public.tickets (empresa_id, local_id, titulo, urgencia, area_gestion_id)
  values (:'emp_a', :'palermo', 'Pared descascarada', 'baja', :'pintura') returning id as t1 \gset
insert into public.tickets (empresa_id, local_id, titulo, urgencia, equipo_id, descripcion)
  values (:'emp_a', :'palermo', 'Freidora no calienta', 'alta', :'freidora', 'No prende') returning id as t2 \gset
insert into public.tickets (empresa_id, local_id, titulo, urgencia)
  values (:'emp_a', :'palermo', 'Puerta del baño', 'media') returning id as t3 \gset
insert into public.tickets (empresa_id, local_id, titulo, urgencia)
  values (:'emp_a', :'belgrano', 'Luz quemada', 'baja') returning id as t4 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

-- Quien no gestiona tickets no puede; tampoco otra empresa.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.sumar_tickets_a_ot(array[%L, %L]::uuid[]) $$, :'t1', :'t2'),
  '42501', null, 'El técnico no junta tickets');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.sumar_tickets_a_ot(array[%L]::uuid[]) $$, :'t1'),
  '42501', null, 'Otra empresa no puede');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(format($$ select public.sumar_tickets_a_ot(array[%L, %L]::uuid[]) $$, :'t1', :'t4'),
  '22023', null, 'No se juntan tickets de locales distintos');
select throws_ok($$ select public.sumar_tickets_a_ot(array[]::uuid[]) $$, '22023', null, 'Hace falta al menos un ticket');

select public.sumar_tickets_a_ot(array[:'t1', :'t2']::uuid[]) as ot \gset
select results_eq(format($$ select prioridad::text, origen::text, local_id from public.ordenes_trabajo where id = %L $$, :'ot'),
  format($$ values ('alta', 'ticket', %L::uuid) $$, :'palermo'), 'La OT nueva toma la urgencia más alta y el local');
select is((select titulo from public.ordenes_trabajo where id = :'ot'), 'Pared descascarada y 1 más', 'Título con la cantidad');
select ok((select descripcion like '%Freidora no calienta – No prende%' from public.ordenes_trabajo where id = :'ot'),
  'La descripción lista los tickets');
select is((select area_gestion_id from public.ordenes_trabajo where id = :'ot'), null::uuid, 'Especialidades distintas: sin especialidad');
select is((select count(*)::int from public.ot_equipos where ot_id = :'ot' and equipo_id = :'freidora'), 1, 'Suma el equipo del ticket');
select is((select count(*)::int from public.tickets where ot_id = :'ot' and estado = 'convertido_en_ot'), 2,
  'Los dos tickets quedan convertidos en esa OT');

-- Sumar otro ticket a la OT que todavía no empezó.
select is(public.sumar_tickets_a_ot(array[:'t3']::uuid[], :'ot'), :'ot'::uuid, 'Se suma un ticket a la OT existente');
select ok((select descripcion like '%Tickets sumados:%Puerta del baño%' from public.ordenes_trabajo where id = :'ot'),
  'La descripción suma el ticket nuevo');
select throws_ok(format($$ select public.sumar_tickets_a_ot(array[%L]::uuid[], %L) $$, :'t3', :'ot'),
  '22023', null, 'Un ticket ya pasado a OT no se vuelve a sumar');
select throws_ok(format($$ select public.sumar_tickets_a_ot(array[%L]::uuid[], %L) $$, :'t4', :'ot'),
  '22023', null, 'No se suma un ticket de otro local');
reset role;

-- Validada la OT: todos sus tickets quedan resueltos.
select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'validada' where id = :'ot';
select is((select count(*)::int from public.tickets where ot_id = :'ot' and estado = 'resuelto'), 3,
  'Validada la OT, los tres tickets quedan resueltos');

-- Cancelada otra OT con dos tickets: los dos vuelven a revisión.
select set_config('app.cambio_estado_ot', '', true);
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo, urgencia) values (:'emp_a', :'palermo', 'A', 'baja') returning id as t5 \gset
insert into public.tickets (empresa_id, local_id, titulo, urgencia) values (:'emp_a', :'palermo', 'B', 'baja') returning id as t6 \gset
select public.sumar_tickets_a_ot(array[:'t5', :'t6']::uuid[], null, 'Arreglos varios') as ot2 \gset
select is((select titulo from public.ordenes_trabajo where id = :'ot2'), 'Arreglos varios', 'Se puede poner el título');
reset role;
select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'cancelada' where id = :'ot2';
select results_eq(format($$ select count(*)::int from public.tickets where id in (%L, %L) and estado = 'en_revision' and ot_id is null $$,
  :'t5', :'t6'), $$ values (2) $$, 'Cancelada la OT, los dos tickets vuelven a revisión');

select * from finish();
rollback;
