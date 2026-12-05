begin;
\ir ../helpers/comunes.psql
select plan(10);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as panol_central \gset
insert into public.depositos (empresa_id, nombre, tipo) values (:'emp_a', 'Taller', 'secundario') returning id as taller \gset
insert into public.depositos (empresa_id, nombre, tipo, tecnico_id) values (:'emp_a', 'Camioneta', 'movil_tecnico', :'tecnico') returning id as camioneta \gset
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.depositos (empresa_id, nombre) values (:'emp_b', 'Pañol B') returning id as panol_b \gset
reset role;

select pruebas.como(:'panol');
set local role authenticated;
-- Alta con su lugar, sin decir si es asignación o préstamo.
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id)
  values (:'emp_a', 'TAL-01', 'Taladro', :'panol_central') returning id as taladro \gset
select is((select deposito_id from public.herramientas where id = :'taladro'), :'panol_central'::uuid, 'Se guarda en su lugar');
select throws_ok(format($$ insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (%L, 'X-1', 'X', %L) $$, :'emp_a', :'camioneta'),
  '22023', null, 'No se guarda en la caja de un técnico');
select throws_ok(format($$ insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (%L, 'X-2', 'X', %L) $$, :'emp_a', :'panol_b'),
  '22023', null, 'No se guarda en un depósito de otra empresa');
select throws_ok(format($$ update public.herramientas set deposito_id = %L where id = %L $$, :'taller', :'taladro'),
  '42501', null, 'El lugar no se cambia a mano');

-- Cambiar de lugar.
select public.mover_herramienta(:'taladro', :'taller', 'Para la obra del taller', 1);
select is((select deposito_id from public.herramientas where id = :'taladro'), :'taller'::uuid, 'Cambia de lugar');
select is((select deposito_id from public.herramienta_movimientos where herramienta_id = :'taladro' and tipo = 'traslado'), :'taller'::uuid,
  'El cambio queda en el historial con el lugar');
select throws_ok(format($$ select public.mover_herramienta(%L, %L, null, 2) $$, :'taladro', :'taller'), '22023', null, 'Elegí otro lugar');

-- Prestada no se mueve; al devolver queda en su lugar.
select public.entregar_herramienta(:'taladro', :'tecnico', 'prestamo', null, null, null, null, 'Técnico', null, true) as prest \gset
select throws_ok(format($$ select public.mover_herramienta(%L, %L, null, 3) $$, :'taladro', :'panol_central'), '22023', null, 'Lo que alguien tiene no se mueve');
select public.devolver_herramienta(:'prest', 'ok', null, 'Técnico', null, true);
select is((select deposito_id from public.herramientas where id = :'taladro'), :'taller'::uuid, 'Al devolverla vuelve a su lugar');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.mover_herramienta(%L, %L, null, 4) $$, :'taladro', :'panol_central'), '42501', null, 'El técnico no mueve herramientas');
reset role;

select * from finish();
rollback;
