begin;
\ir ../helpers/comunes.psql
select plan(6);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

\set def_vacia '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"General","campos":[]}]}'

select pruebas.como(:'admin_a');
set local role authenticated;

insert into public.formularios (empresa_id, nombre, borrador) values (:'emp_a', 'Apertura', :'def_vacia') returning id as general \gset
select is((select uso from public.formularios where id = :'general'), 'general', 'Por defecto el formulario es de uso general');

insert into public.formularios (empresa_id, nombre, borrador, uso, tipos_equipo)
  values (:'emp_a', 'Freidora', :'def_vacia', 'equipo', array['Freidora']) returning id as freidora \gset
select is((select tipos_equipo from public.formularios where id = :'freidora'), array['Freidora'], 'Se guardan los tipos de equipo');

select throws_ok(
  format($$ update public.formularios set uso = 'local' where id = %L $$, :'freidora'),
  '23514', null, 'Un formulario que no es de equipos no lleva tipos de equipo');
select throws_ok(
  format($$ update public.formularios set uso = 'otro' where id = %L $$, :'general'),
  '23514', null, 'Solo general, equipo o local');

update public.formularios set uso = 'local' where id = :'general';
select is((select uso from public.formularios where id = :'general'), 'local', 'El administrador cambia para qué se usa');
reset role;

-- Aislamiento: la empresa B no ve ni cambia los formularios de A.
select pruebas.como(:'admin_b');
set local role authenticated;
update public.formularios set uso = 'general', tipos_equipo = '{}' where id = :'freidora';
reset role;
select is((select uso from public.formularios where id = :'freidora'), 'equipo', 'Otra empresa no cambia el uso');

select * from finish();
rollback;
