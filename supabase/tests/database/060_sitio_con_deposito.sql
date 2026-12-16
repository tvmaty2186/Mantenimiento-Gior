begin;
\ir ../helpers/comunes.psql
select plan(7);

-- ADR 107: cada sitio de tipo Depósito o Pañol tiene su depósito de stock.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol Barracas') returning id as suelto \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng)
  values (:'emp_a', 'Depósito Avellaneda', '{deposito}', -34.66, -58.36) returning id as avellaneda \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng)
  values (:'emp_a', 'Pañol Barracas', '{taller,panol}', -34.64, -58.37) returning id as barracas \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng)
  values (:'emp_a', 'Oficina', '{oficina}', -34.59, -58.42) returning id as oficina \gset

select is((select count(*)::int from public.depositos where sitio_id = :'avellaneda' and nombre = 'Depósito Avellaneda'), 1,
  'El sitio de tipo Depósito crea su depósito');
select is((select sitio_id from public.depositos where id = :'suelto'), :'barracas'::uuid,
  'Si ya había un depósito con ese nombre, se enlaza ese');
select is((select count(*)::int from public.depositos where empresa_id = :'emp_a' and nombre = 'Pañol Barracas'), 1,
  'No se duplica');
select is((select count(*)::int from public.depositos where sitio_id = :'oficina'), 0, 'Una oficina no tiene depósito');

update public.sitios set nombre = 'Depósito Sarandí', version = 1 where id = :'avellaneda';
select is((select nombre from public.depositos where sitio_id = :'avellaneda'), 'Depósito Sarandí',
  'Al renombrar el sitio se renombra su depósito');
update public.sitios set activo = false, version = 2 where id = :'avellaneda';
select is((select activo from public.depositos where sitio_id = :'avellaneda'), false, 'La baja del sitio da de baja el depósito');

update public.sitios set tipos = '{oficina,deposito}', version = 1 where id = :'oficina';
select is((select count(*)::int from public.depositos where sitio_id = :'oficina'), 1, 'Si se le agrega Depósito, se crea');
reset role;

select * from finish();
