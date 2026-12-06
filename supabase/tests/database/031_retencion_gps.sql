begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select throws_ok(
  format($$ insert into public.config_seguimiento (empresa_id, activo, intervalo_seg) values (%L, true, 121) $$, :'emp_a'),
  '23514', null, 'La posición se manda cada 2 minutos como máximo');
insert into public.config_seguimiento (empresa_id, activo, intervalo_seg, dias, hora_desde, hora_hasta)
  values (:'emp_a', true, 120, '{1,2,3,4,5,6,7}', '00:00', '00:00');
select is((select intervalo_seg from public.config_seguimiento where empresa_id = :'emp_a'), 120, 'Cada 120 s se acepta');
reset role;

-- Una posición vieja (16 días) y una de ayer, cargadas directo para la prueba.
insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, origen, registrada_en)
  values (:'emp_a', :'tecnico', -34.6, -58.4, 'seguimiento', now() - interval '16 days') returning id as vieja \gset
insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, origen, registrada_en)
  values (:'emp_a', :'tecnico', -34.6, -58.4, 'seguimiento', now() - interval '1 day') returning id as nueva \gset

select is((select count(*)::int from public.auditoria where tabla = 'ubicaciones_tecnico'), 0,
  'Las posiciones no se copian al historial de cambios');
select throws_ok(
  format($$ delete from public.ubicaciones_tecnico where id = %L $$, :'vieja'),
  '42501', null, 'Ni siquiera la vieja se borra fuera de la purga');
select throws_ok(
  format($$ update public.ubicaciones_tecnico set lat = 0 where id = %L $$, :'nueva'),
  '42501', null, 'Las posiciones no se editan');

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok($$ select privado.purgar_ubicaciones() $$, '42501', null, 'Una persona no puede correr la purga');
reset role;

select is(privado.purgar_ubicaciones(), 1, 'La purga borra solo lo de más de 15 días');
select results_eq(
  format($$ select id from public.ubicaciones_tecnico where usuario_id = %L $$, :'tecnico'),
  format($$ values (%L::uuid) $$, :'nueva'),
  'La posición de ayer queda');

select set_config('gior.purga_ubicaciones', 'si', true);
select throws_ok(
  format($$ delete from public.ubicaciones_tecnico where id = %L $$, :'nueva'),
  '42501', null, 'Una posición reciente no se borra aunque se active la purga');

select * from finish();
rollback;
