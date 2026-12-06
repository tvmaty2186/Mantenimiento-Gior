begin;
\ir ../helpers/comunes.psql
select plan(10);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('otro@a.test') as otro \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'otro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

-- El técnico acepta: la hora y el usuario los pone el servidor.
select pruebas.como(:'tecnico');
set local role authenticated;
insert into public.terminos_aceptaciones (empresa_id, version, plataforma, dispositivo)
  values (:'emp_a', '2026-12-06', 'android', 'Pixel 8') returning id as acepto \gset
select is((select usuario_id from public.terminos_aceptaciones where id = :'acepto'), :'tecnico'::uuid, 'Queda a nombre de quien inició sesión');
select ok((select aceptado_en from public.terminos_aceptaciones where id = :'acepto') <= now(), 'Con la hora del servidor');
select throws_ok(
  format($$ insert into public.terminos_aceptaciones (empresa_id, version, plataforma) values (%L, '2026-12-06', 'android') $$, :'emp_a'),
  '23505', null, 'La misma versión se acepta una sola vez');
select throws_ok(
  format($$ insert into public.terminos_aceptaciones (empresa_id, version, plataforma) values (%L, '2026-12-07', 'android') $$, :'emp_b'),
  '42501', null, 'No acepta en una empresa donde no está');
select throws_ok(
  format($$ update public.terminos_aceptaciones set version = '2026-01-01' where id = %L $$, :'acepto'),
  '42501', null, 'La aceptación no se cambia');
select throws_ok(
  format($$ delete from public.terminos_aceptaciones where id = %L $$, :'acepto'),
  '42501', null, 'La aceptación no se borra');
reset role;

-- Otro técnico no ve la aceptación ajena; el administrador de la empresa sí; otra empresa no.
select pruebas.como(:'otro');
set local role authenticated;
select is((select count(*)::int from public.terminos_aceptaciones), 0, 'Un compañero no ve la aceptación ajena');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.terminos_aceptaciones), 1, 'El administrador la ve');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.terminos_aceptaciones), 0, 'Otra empresa no la ve');
reset role;

select is((select count(*)::int from public.auditoria where tabla = 'terminos_aceptaciones'), 1, 'Queda en el historial de cambios');

select * from finish();
rollback;
