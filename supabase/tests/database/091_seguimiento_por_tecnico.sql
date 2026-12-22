begin;
\ir ../helpers/comunes.psql
select plan(14);

-- ADR 152: el horario de la empresa es para quien no tiene turnos; con turnos, se sigue en sus turnos de trabajo o
-- guardia activa; el tilde "Seguir las 24 horas" sigue siempre. Con el seguimiento de la empresa apagado, a nadie.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('libre@a.test') as libre \gset
select pruebas.crear_usuario('turnero@a.test') as turnero \gset
select pruebas.crear_usuario('franco@a.test') as franco \gset
select pruebas.crear_usuario('siempre@a.test') as siempre \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id)
  select u, :'emp_a', pruebas.rol(:'emp_a', 'Técnico') from unnest(array[:'libre', :'turnero', :'franco', :'siempre']::uuid[]) u;
insert into public.config_seguimiento (empresa_id, activo, dias, hora_desde, hora_hasta)
  values (:'emp_a', true, '{1,2,3,4,5}', '08:00', '18:00')
  on conflict (empresa_id) do update set activo = true, dias = '{1,2,3,4,5}', hora_desde = '08:00', hora_hasta = '18:00';

-- Miércoles 23/12/2026. El "turnero" trabaja de 20 a 24; el "franco" tiene franco ese día.
insert into public.turnos_publicados (empresa_id, usuario_id, fecha, inicio, fin, tipo, nombre) values
  (:'emp_a', :'turnero', '2026-12-23', '2026-12-23 20:00-03', '2026-12-24 00:00-03', 'trabajo', 'Noche'),
  (:'emp_a', :'turnero', '2026-12-24', '2026-12-24 08:00-03', '2026-12-24 12:00-03', 'guardia_pasiva', 'Guardia pasiva'),
  (:'emp_a', :'franco', '2026-12-23', '2026-12-23 00:00-03', '2026-12-24 00:00-03', 'franco', 'Franco');

select ok(privado.en_horario_seguimiento(:'emp_a', :'libre', '2026-12-23 12:00-03'), 'Sin turnos: el horario de la empresa');
select ok(not privado.en_horario_seguimiento(:'emp_a', :'libre', '2026-12-23 22:00-03'), 'Sin turnos: fuera del horario de la empresa, no');
select ok(privado.en_horario_seguimiento(:'emp_a', :'turnero', '2026-12-23 22:00-03'), 'Con turnos: en su turno de trabajo, sí');
select ok(not privado.en_horario_seguimiento(:'emp_a', :'turnero', '2026-12-23 12:00-03'), 'Con turnos: fuera de su turno, no (aunque la empresa trabaje)');
select ok(not privado.en_horario_seguimiento(:'emp_a', :'turnero', '2026-12-24 10:00-03'), 'Guardia pasiva: no');
select ok(not privado.en_horario_seguimiento(:'emp_a', :'franco', '2026-12-23 12:00-03'), 'De franco: no');

-- Seguir las 24 horas: solo lo cambia quien configura el seguimiento.
select pruebas.como(:'siempre');
set local role authenticated;
select throws_ok(format($$ select public.guardar_seguimiento_24h(%L, %L, true) $$, :'emp_a', :'siempre'),
  '42501', null, 'El técnico no se lo cambia');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select lives_ok(format($$ select public.guardar_seguimiento_24h(%L, %L, true) $$, :'emp_a', :'siempre'), 'El administrador lo prende');
select is((select seguir_24h from public.seguimiento_tecnicos(:'emp_a') where usuario_id = :'siempre'), true, 'El panel lo ve');
reset role;
select ok(privado.en_horario_seguimiento(:'emp_a', :'siempre', '2026-12-27 03:00-03'), '24 horas: un domingo a las 3, sí');

-- La app recibe el tilde y sus turnos.
insert into public.turnos_publicados (empresa_id, usuario_id, fecha, inicio, fin, tipo, nombre)
  values (:'emp_a', :'siempre', privado.hoy_ar(), now() - interval '1 hour', now() + interval '1 hour', 'trabajo', 'Ahora');
select pruebas.como(:'siempre');
set local role authenticated;
select is((public.mi_seguimiento(:'emp_a') ->> 'seguir_24h')::boolean, true, 'La app sabe que lo siguen las 24 horas');
select is(jsonb_array_length(public.mi_seguimiento(:'emp_a') -> 'turnos'), 1, 'Y sus turnos cercanos');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select con_turnos from public.seguimiento_tecnicos(:'emp_a') where usuario_id = :'siempre'), true, 'El panel sabe quién tiene turnos');
reset role;

-- Con el seguimiento de la empresa apagado no se sigue a nadie.
update public.config_seguimiento set activo = false where empresa_id = :'emp_a';
select ok(not privado.en_horario_seguimiento(:'emp_a', :'siempre', '2026-12-23 12:00-03'), 'Apagado: ni siquiera el de 24 horas');

select * from finish();
rollback;
