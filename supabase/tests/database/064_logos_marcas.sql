begin;
\ir ../helpers/comunes.psql
select plan(9);

-- ADR 113: logo de cada marca de locales, por empresa.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.marcas_locales (empresa_id, nombre) values (:'emp_a', '  Kentucky  ') returning id as kentucky \gset
select is((select nombre from public.marcas_locales where id = :'kentucky'), 'Kentucky', 'El nombre se guarda sin espacios de más');
select throws_ok(
  format($$ insert into public.marcas_locales (empresa_id, nombre) values (%L, 'KENTUCKY') $$, :'emp_a'),
  '23505', null, 'Una marca por nombre en cada empresa (sin importar mayúsculas)');
select throws_ok(
  format($$ update public.marcas_locales set logo_ruta = %L, version = 1 where id = %L $$,
         'marca_local/' || :'kentucky' || '/' || gen_random_uuid() || '.png', :'kentucky'),
  '22023', null, 'El logo tiene que estar subido');
select :'kentucky' as k \gset
select 'marca_local/' || :'k' || '/' || gen_random_uuid() || '.png' as logo \gset
insert into storage.objects (bucket_id, name) values ('marca', :'logo');
update public.marcas_locales set logo_ruta = :'logo', version = 1 where id = :'kentucky';
select is((select logo_ruta from public.marcas_locales where id = :'kentucky'), :'logo', 'Quien edita locales carga el logo');
-- Un archivo subido en otra carpeta (lo sube el sistema) no sirve como logo de la marca.
reset role;
select 'marca_local/' || gen_random_uuid() || '/' || gen_random_uuid() || '.png' as ajena \gset
insert into storage.objects (bucket_id, name) values ('marca', :'ajena');
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(
  format($$ update public.marcas_locales set logo_ruta = %L, version = 2 where id = %L $$, :'ajena', :'kentucky'),
  '23514', null, 'La ruta tiene que ser de esa misma marca');
select throws_ok(
  format($$ delete from public.marcas_locales where id = %L $$, :'kentucky'),
  '42501', null, 'Las marcas no se borran');
reset role;

-- Aislamiento: la empresa B no ve ni cambia las marcas de A, ni sube logos a su nombre.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.marcas_locales where empresa_id = :'emp_a'), 0, 'Admin B no ve las marcas de A');
update public.marcas_locales set logo_ruta = null, version = 2 where id = :'kentucky';
select throws_ok(
  format($$ insert into storage.objects (bucket_id, name) values ('marca', %L) $$,
         'marca_local/' || :'kentucky' || '/' || gen_random_uuid() || '.png'),
  '42501', null, 'Admin B no sube logos a una marca de A');
reset role;
select is((select logo_ruta from public.marcas_locales where id = :'kentucky'), :'logo', 'Admin B no cambia el logo de A');

select * from finish();
