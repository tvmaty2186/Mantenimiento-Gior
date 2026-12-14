begin;
\ir ../helpers/comunes.psql
select plan(14);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select is((select count(*)::int from public.fichas_turno where empresa_id = :'emp_a'), 8, 'Una empresa nueva trae 8 fichas (turnos y ausencias)');

select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.fichas_turno), 8, 'El administrador ve solo las fichas de su empresa');
select id as manana from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'M' \gset
select id as noche from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'N' \gset
select id as franco from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'F' \gset
select lives_ok(format($$ insert into public.fichas_turno (empresa_id, nombre, sigla, color, tipo, hora_desde, hora_hasta)
  values (%L, 'Partido 06 a 14', 'P', '#123456', 'trabajo', '06:00', '14:00') $$, :'emp_a'), 'El administrador crea una ficha');
select throws_ok(format($$ insert into public.fichas_turno (empresa_id, nombre, sigla, color, tipo) values (%L, 'Ajena', 'A', '#123456', 'franco') $$, :'emp_b'),
  '42501', null, 'No crea fichas en otra empresa');

-- Celdas de la planilla.
select lives_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-01', %L) $$, :'emp_a', :'tecnico', :'manana'),
  'Se pone la ficha Mañana el 01/12');
select is((select to_char(inicio at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') || ' a ' ||
                  to_char(fin at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI')
           from public.turnos where usuario_id = :'tecnico' and fecha = '2026-12-01'),
  '01/12 08:00 a 01/12 17:00', 'El turno toma el horario de la ficha');
select lives_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-01', %L) $$, :'emp_a', :'tecnico', :'noche'),
  'Se cambia la ficha de la celda');
select is((select count(*)::int from public.turnos where usuario_id = :'tecnico' and fecha = '2026-12-01'), 1, 'Sigue habiendo una sola ficha ese día');
select is((select to_char(fin at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') from public.turnos
           where usuario_id = :'tecnico' and fecha = '2026-12-01'), '02/12 01:00', 'El turno de noche termina al día siguiente');
select lives_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-02', %L) $$, :'emp_a', :'tecnico', :'franco'),
  'Franco el día siguiente aunque la noche anterior termine a la 01');
select lives_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-02', null) $$, :'emp_a', :'tecnico'),
  'Se vacía una celda');
select is((select count(*)::int from public.turnos where usuario_id = :'tecnico' and fecha = '2026-12-02'), 0, 'La celda quedó vacía');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-03', %L) $$, :'emp_a', :'tecnico', :'manana'),
  '42501', null, 'El técnico no carga turnos');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.asignar_ficha_turno(%L, %L, '2026-12-03', %L) $$, :'emp_b', :'admin_b', :'manana'),
  '22023', null, 'No se usa una ficha de otra empresa');
reset role;

select * from finish();
rollback;
