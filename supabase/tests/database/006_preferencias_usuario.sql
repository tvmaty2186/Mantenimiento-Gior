begin;
\ir ../helpers/comunes.psql
select plan(6);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('ana@a.test') as ana \gset
select pruebas.crear_usuario('beto@b.test') as beto \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'ana') as emp_a \gset
select public.crear_empresa('Empresa B', :'beto') as emp_b \gset
reset role;

select pruebas.como(:'ana');
set local role authenticated;
select lives_ok(format($$ select public.guardar_preferencia('tabla:roles', '{"version":1,"anchos":{"permiso":220}}', %L) $$, :'emp_a'),
  'Ana guarda el ancho de una columna');
select lives_ok(format($$ select public.guardar_preferencia('tabla:roles', '{"version":1,"anchos":{"permiso":260}}', %L) $$, :'emp_a'),
  'Guardar de nuevo reemplaza la preferencia');
select lives_ok($$ select public.guardar_preferencia('general', '{"tema":"oscuro"}') $$, 'Preferencia general (sin empresa)');
select is((select (valor -> 'anchos' ->> 'permiso')::int from public.preferencias_usuario where clave = 'tabla:roles'), 260,
  'Se conserva el último valor');
select throws_ok(format($$ select public.guardar_preferencia('tabla:roles', '{}', %L) $$, :'emp_b'),
  '42501', null, 'No puede guardar preferencias en una empresa ajena');
reset role;

select pruebas.como(:'beto');
set local role authenticated;
select is((select count(*)::int from public.preferencias_usuario), 0, 'Beto no ve las preferencias de Ana');
reset role;

select * from finish();
rollback;
