begin;
\ir ../helpers/comunes.psql
select plan(4);

-- ADR 105: el Administrador no es técnico; el rol Técnico sí.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec.a@a.test') as tec_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec_a', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select ok(not privado.es_tecnico(:'admin_a', :'emp_a'), 'El Administrador no es técnico');
select ok(privado.es_tecnico(:'tec_a', :'emp_a'), 'El Técnico es técnico');

select pruebas.como(:'admin_a');
set local role authenticated;
select is((select array_agg(id) from public.tecnicos_empresa(:'emp_a')), array[:'tec_a'::uuid], 'La lista de técnicos no trae al Administrador');
select is((select count(*)::int from public.personal_empresa(:'emp_a') where es_tecnico), 1, 'En el personal, solo uno es técnico');
reset role;

select * from finish();
rollback;
