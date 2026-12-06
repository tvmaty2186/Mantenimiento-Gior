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
insert into public.config_seguimiento (empresa_id, activo, dias, hora_desde, hora_hasta)
  values (:'emp_a', true, '{1,2,3,4,5,6,7}', '00:00', '00:00');
select is((select distancia_minima_m from public.config_seguimiento where empresa_id = :'emp_a'), 50, 'Por defecto, 50 metros');
reset role;

-- A = Palermo; A + ~20 m; B = ~500 m más al norte.
select pruebas.como(:'tecnico');
set local role authenticated;
select is(public.registrar_ubicacion(:'emp_a', -34.588900, -58.430500, 10, now() - interval '60 minutes') ->> 'guardada', 'true',
  'La primera posición se guarda');
select is(public.registrar_ubicacion(:'emp_a', -34.588720, -58.430500, 10, now() - interval '55 minutes') ->> 'motivo', 'mismo_lugar',
  'A menos de 50 m de la anterior no se guarda');
select is(public.registrar_ubicacion(:'emp_a', -34.588900, -58.430500, 10, now() - interval '25 minutes') ->> 'guardada', 'true',
  'Quieto en el mismo lugar, igual se guarda una cada 30 minutos');
select is(public.registrar_ubicacion(:'emp_a', -34.584400, -58.430500, 10, now() - interval '20 minutes') ->> 'guardada', 'true',
  'Si se movió más de 50 m, se guarda');
select is(public.registrar_ubicacion(:'emp_a', -34.584400, -58.430500, 10, now() - interval '15 minutes', 'accion') ->> 'guardada', 'true',
  'Las posiciones de acciones se guardan siempre');
select is((select count(*)::int from public.ubicaciones_tecnico where usuario_id = :'tecnico'), 4, 'Quedan 4 posiciones, no 5');
reset role;

-- La empresa puede cambiar la distancia (entre 10 y 500 m).
select pruebas.como(:'admin_a');
set local role authenticated;
update public.config_seguimiento set distancia_minima_m = 10, version = 1 where empresa_id = :'emp_a';
select throws_ok(
  format($$ update public.config_seguimiento set distancia_minima_m = 600, version = 2 where empresa_id = %L $$, :'emp_a'),
  '23514', null, 'Más de 500 m no se acepta');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select is(public.registrar_ubicacion(:'emp_a', -34.584220, -58.430500, 10, now() - interval '10 minutes') ->> 'guardada', 'true',
  'Con 10 m de mínimo, 20 m ya cuentan como otro lugar');
reset role;

select * from finish();
rollback;
