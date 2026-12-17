begin;
\ir ../helpers/comunes.psql
select plan(14);

-- ADR 111: tipos de equipo en una lista gestionable por empresa.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select ok((select count(*) from public.tipos_equipo where empresa_id = :'emp_a' and nombre = 'Heladera') = 1,
  'Una empresa nueva arranca con la lista de tipos de siempre');

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Local A') returning id as local_a \gset
insert into public.tipos_equipo (empresa_id, nombre) values (:'emp_a', '  Cortadora   de fiambre ') returning id as cortadora \gset
select is((select nombre from public.tipos_equipo where id = :'cortadora'), 'Cortadora de fiambre', 'El nombre se guarda sin espacios de más');
select throws_ok(
  format($$ insert into public.tipos_equipo (empresa_id, nombre) values (%L, 'HELADERA') $$, :'emp_a'),
  '23505', null, 'No se repite el nombre (sin importar mayúsculas)');

insert into public.equipos (empresa_id, local_id, nombre, tipo) values (:'emp_a', :'local_a', 'Cortadora 1', 'cortadora de fiambre')
  returning id as equipo \gset
select is((select tipo from public.equipos where id = :'equipo'), 'Cortadora de fiambre', 'El equipo queda con el nombre de la lista');
select throws_ok(
  format($$ insert into public.equipos (empresa_id, local_id, nombre, tipo) values (%L, %L, 'X', 'Nave espacial') $$, :'emp_a', :'local_a'),
  '23514', null, 'Un tipo que no está en la lista se rechaza');

insert into public.formularios (empresa_id, nombre, borrador, uso, tipos_equipo)
  values (:'emp_a', 'Limpieza cortadora', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"General","campos":[]}]}'::jsonb, 'equipo', array['CORTADORA DE FIAMBRE', 'Cortadora de fiambre']) returning id as form \gset
select is((select tipos_equipo from public.formularios where id = :'form'), array['Cortadora de fiambre'],
  'El formulario guarda los tipos con el nombre de la lista y sin repetir');
select throws_ok(
  format($$ update public.formularios set tipos_equipo = array['Nave espacial'] where id = %L $$, :'form'),
  '23514', null, 'El formulario solo acepta tipos de la lista');

update public.tipos_equipo set nombre = 'Fiambrera', version = 1 where id = :'cortadora';
select is((select tipo from public.equipos where id = :'equipo'), 'Fiambrera', 'Renombrar el tipo renombra sus equipos');
select is((select tipos_equipo from public.formularios where id = :'form'), array['Fiambrera'], 'y sus formularios');

update public.tipos_equipo set activo = false, version = 2 where id = :'cortadora';
update public.equipos set marca = 'Berkel', version = 2 where id = :'equipo';
select is((select marca from public.equipos where id = :'equipo'), 'Berkel', 'Un equipo con un tipo dado de baja se sigue pudiendo editar');
select throws_ok(
  format($$ insert into public.equipos (empresa_id, local_id, nombre, tipo) values (%L, %L, 'Y', 'Fiambrera') $$, :'emp_a', :'local_a'),
  '23514', null, 'Un tipo dado de baja no se puede elegir');
select throws_ok(
  format($$ delete from public.tipos_equipo where id = %L $$, :'cortadora'),
  '42501', null, 'Los tipos no se borran (baja lógica)');
reset role;

-- Aislamiento: la empresa B no ve ni cambia los tipos de A.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tipos_equipo where empresa_id = :'emp_a'), 0, 'Admin B no ve los tipos de A');
update public.tipos_equipo set nombre = 'Hackeado', version = 3 where id = :'cortadora';
reset role;
select is((select nombre from public.tipos_equipo where id = :'cortadora'), 'Fiambrera', 'Admin B no cambia los tipos de A');

select * from finish();
