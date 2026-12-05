begin;
\ir ../helpers/comunes.psql
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('nuevo@c.test') as nuevo \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.alta_empresa('Parrilla Norte', '30-12345678-9') as alta \gset
reset role;

select (:'alta'::jsonb ->> 'empresa')::uuid as emp_c \gset
select (:'alta'::jsonb ->> 'rol_administrador')::uuid as rol_c \gset

select is((select nombre from public.empresas where id = :'emp_c'), 'Parrilla Norte', 'El superadministrador crea la empresa');
select is((select count(*)::int from public.roles where empresa_id = :'emp_c'),
          (select count(*)::int from public.roles where es_plantilla and activo), 'Con los roles de las plantillas');
select is((select nombre from public.roles where id = :'rol_c'), 'Administrador', 'Devuelve el rol de administrador');
select is((select count(*)::int from public.membresias where empresa_id = :'emp_c'), 0, 'Sin miembros hasta invitar');

select pruebas.como(:'super');
set local role authenticated;
select throws_ok($$ select public.alta_empresa('parrilla norte') $$, '23505', null, 'No repite nombres');
select throws_ok($$ select public.alta_empresa('Otra', '123') $$, '22023', null, 'CUIT con formato');
select throws_ok($$ select public.alta_empresa('   ') $$, '22023', null, 'Nombre obligatorio');
-- El primer administrador se invita como a cualquiera.
select public.invitar_usuario(:'emp_c', 'nuevo@c.test', 'Nuevo', :'rol_c');
select is((select administradores from public.empresas_gior() where id = :'emp_c'), array['nuevo@c.test'],
          'La lista muestra quién administra');
select is((select count(*)::int from public.empresas_gior()), 2, 'El superadministrador ve todas las empresas');
update public.empresas set activo = false, version = 1 where id = :'emp_c';
select is((select activo from public.empresas_gior() where id = :'emp_c'), false, 'Puede desactivarla');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok($$ select public.alta_empresa('Mía') $$, '42501', null, 'Un administrador común no crea empresas');
select throws_ok($$ select * from public.empresas_gior() $$, '42501', null, 'Ni ve la lista de todas');
reset role;

select * from finish();
rollback;
