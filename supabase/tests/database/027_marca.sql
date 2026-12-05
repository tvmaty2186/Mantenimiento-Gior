begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

-- Cualquiera la lee, incluso sin sesión (pantalla de ingreso).
set local role anon;
select is((select nombre from public.marca_sistema()), 'Mantenimiento Gior', 'Sin sesión se lee el nombre');
select throws_ok($$ select nombre from public.config_sistema $$, '42501', null, 'Sin sesión no lee la tabla');
reset role;

-- Un administrador de empresa no cambia la marca del sistema.
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok($$ select public.guardar_marca('Otro', null, 1) $$, '42501', null, 'Solo el superadministrador');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', 'sistema/%s.png') $$, gen_random_uuid()),
  '42501', null, 'Un administrador no sube el logo del sistema');
select throws_ok($$ update public.config_sistema set nombre = 'Otro' $$, '42501', null, 'No se cambia a mano');
reset role;

select pruebas.como(:'super');
set local role authenticated;
select ('sistema/' || gen_random_uuid() || '.png') as logo \gset
select throws_ok(format($$ select public.guardar_marca('Servicios Norte', %L, 1) $$, :'logo'), '22023', null, 'El logo tiene que estar subido');
insert into storage.objects (bucket_id, name) values ('marca', :'logo');
select is(public.guardar_marca('  Servicios Norte ', :'logo', 1), 2, 'El superadministrador guarda nombre y logo');
select is((select nombre || '|' || logo_ruta from public.config_sistema), 'Servicios Norte|' || :'logo', 'Queda guardado');
select throws_ok($$ select public.guardar_marca('Otro', null, 1) $$, '40001', null, 'Versión vieja: conflicto');
reset role;

select * from finish();
rollback;
