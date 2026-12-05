begin;
\ir ../helpers/comunes.psql
select plan(11);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Freidora') returning id as eq1, codigo_qr as qr_original \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Horno') returning id as eq2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select is(public.asignar_qr_equipo(:'eq1', ' 000123 ', 1), 2, 'Se asigna una etiqueta ya impresa');
select is((select codigo_qr from public.equipos where id = :'eq1'), '000123', 'El código queda sin espacios');
select results_eq(
  format($$ select codigo_anterior, codigo_nuevo from public.equipo_etiquetas where equipo_id = %L $$, :'eq1'),
  format($$ values (%L, '000123') $$, :'qr_original'),
  'El cambio de etiqueta queda en el historial');
select throws_ok(
  format($$ select public.asignar_qr_equipo(%L, '000123', 1) $$, :'eq2'),
  '22023', null, 'Una etiqueta no se puede usar en dos equipos');
select throws_ok(
  format($$ select public.asignar_qr_equipo(%L, 'hola mundo', 1) $$, :'eq2'),
  '22023', null, 'Se rechaza un código con caracteres no permitidos');
select is(public.asignar_qr_equipo(:'eq2', 'https://panel.gior.app/e/GIOR-0042', 1), 2,
  'Si se escanea un enlace de etiqueta, se toma el código');
select is((select codigo_qr from public.equipos where id = :'eq2'), 'GIOR-0042', 'Queda el código del enlace');
select throws_ok(
  format($$ update public.equipos set codigo_qr = 'otro', version = 2 where id = %L $$, :'eq2'),
  '42501', null, 'El QR sigue sin poder cambiarse con un UPDATE común');
select throws_ok(
  format($$ update public.equipo_etiquetas set codigo_nuevo = 'x' where equipo_id = %L $$, :'eq1'),
  '42501', null, 'El historial de etiquetas no se modifica');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(
  format($$ select public.asignar_qr_equipo(%L, '999999', 2) $$, :'eq1'),
  '42501', null, 'Sin equipos.editar no se cambia la etiqueta');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.equipo_etiquetas), 0, 'La empresa B no ve el historial de etiquetas de la A');
reset role;

select * from finish();
rollback;
