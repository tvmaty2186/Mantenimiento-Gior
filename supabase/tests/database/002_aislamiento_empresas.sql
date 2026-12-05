begin;
\ir ../helpers/comunes.psql
select plan(10);

-- Preparación (como superadministrador)
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Local A1');
insert into public.locales (empresa_id, nombre) values (:'emp_b', 'Local B1');
reset role;

-- Sesión del administrador de A
select pruebas.como(:'admin_a');
set local role authenticated;

select results_eq($$ select nombre from public.empresas $$, array['Empresa A'],
  'Admin A ve solo su empresa');
select results_eq($$ select nombre from public.locales $$, array['Local A1'],
  'Admin A ve solo locales de su empresa');
select is((select count(*)::int from public.roles where empresa_id = :'emp_b'), 0,
  'Admin A no ve roles de la empresa B');
select is((select count(*)::int from public.membresias where empresa_id = :'emp_b'), 0,
  'Admin A no ve membresías de la empresa B');
select is((select count(*)::int from public.usuarios where id = :'admin_b'), 0,
  'Admin A no ve usuarios de la empresa B');
select is((select count(*)::int from public.auditoria where empresa_id = :'emp_b'), 0,
  'Admin A no ve la auditoría de la empresa B');

select throws_ok(
  format($$ insert into public.locales (empresa_id, nombre) values (%L, 'Intruso') $$, :'emp_b'),
  '42501', null, 'Admin A no puede crear locales en la empresa B');

select is_empty(
  format($$ update public.locales set nombre = 'Hackeado' where empresa_id = %L returning id $$, :'emp_b'),
  'Admin A no puede modificar locales de la empresa B');

select throws_ok(
  $$ select public.crear_empresa('Otra', auth.uid()) $$,
  '42501', null, 'Un administrador de empresa no puede crear empresas');

reset role;

-- Usuario sin sesión (anónimo)
set local role anon;
select throws_ok($$ select * from public.empresas $$, '42501', null,
  'El usuario anónimo no puede leer empresas');
reset role;

select * from finish();
rollback;
