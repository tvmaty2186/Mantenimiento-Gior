begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 183: "Marcar revisado" en el informe diario. Aislamiento por empresa, nadie revisa el suyo y no se cambia.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.crear_usuario('pedro@a.test') as pedro \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')), (:'pedro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select pruebas.como(:'admin_a');
set local role authenticated;
select lives_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha, comentario) values (%L, %L, privado.hoy_ar() - 1, '  Bien  ') $$, :'emp_a', :'juan'),
  'El administrador marca revisado el informe de ayer de Juan');
select is((select comentario from public.revisiones_informe), 'Bien', 'El comentario queda sin espacios de más');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar() - 1) $$, :'emp_a', :'juan'),
  '23505', null, 'Una sola revisión por técnico y día');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar() + 1) $$, :'emp_a', :'pedro'),
  '22023', null, 'No se revisa un día que no pasó');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar()) $$, :'emp_a', :'admin_b'),
  '22023', null, 'El técnico tiene que ser de la empresa');
select throws_ok($$ update public.revisiones_informe set comentario = 'Cambiado' $$, '42501', null, 'No se cambia');
select throws_ok($$ delete from public.revisiones_informe $$, '42501', null, 'Ni se borra');
reset role;
select ok(exists (select 1 from public.auditoria where tabla = 'revisiones_informe'), 'Queda en la auditoría');

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.revisiones_informe), 0, 'La empresa B no ve las revisiones de la A');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar()) $$, :'emp_a', :'pedro'),
  '42501', null, 'Ni revisa informes de la A');
reset role;

select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.revisiones_informe), 1, 'Juan ve que su informe se revisó');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar()) $$, :'emp_a', :'juan'),
  '42501', null, 'Nadie revisa su propio informe');
select throws_ok(format($$ insert into public.revisiones_informe (empresa_id, tecnico_id, fecha) values (%L, %L, privado.hoy_ar()) $$, :'emp_a', :'pedro'),
  '42501', null, 'Un técnico no revisa el de otro');
reset role;
select pruebas.como(:'pedro');
set local role authenticated;
select is((select count(*)::int from public.revisiones_informe), 0, 'Pedro no ve la revisión del informe de Juan');
reset role;

select * from finish();
rollback;
