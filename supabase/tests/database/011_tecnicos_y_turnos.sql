begin;
\ir ../helpers/comunes.psql
select plan(25);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Plomería') returning id as plomeria \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Electricidad') returning id as electricidad \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'));

-- Plantillas: los permisos nuevos llegaron a los roles copiados.
select ok(privado.tiene_permiso('turnos.editar', :'emp_a') and privado.tiene_permiso('tecnicos.administrar', :'emp_a'),
  'El administrador tiene los permisos nuevos de técnicos y turnos');

-- Especialidades y locales.
select lives_ok(
  format($$ select public.guardar_perfil_tecnico(%L, %L, array[%L, %L]::uuid[], array[%L]::uuid[]) $$,
         :'emp_a', :'tecnico', :'plomeria', :'electricidad', :'palermo'),
  'Se guardan especialidades y locales del técnico');
select is((select count(*)::int from public.tecnico_especialidades where usuario_id = :'tecnico'), 2, 'Quedan 2 especialidades');
select lives_ok(
  format($$ select public.guardar_perfil_tecnico(%L, %L, array[%L]::uuid[], array[%L, %L]::uuid[]) $$,
         :'emp_a', :'tecnico', :'electricidad', :'palermo', :'belgrano'),
  'Se puede volver a guardar');
select results_eq(
  format($$ select area_gestion_id from public.tecnico_especialidades where usuario_id = %L $$, :'tecnico'),
  format($$ values (%L::uuid) $$, :'electricidad'),
  'Al guardar se reemplaza la lista de especialidades');
select is((select count(*)::int from public.tecnico_locales where usuario_id = :'tecnico'), 2, 'Quedan 2 locales');
select throws_ok(
  format($$ select public.guardar_perfil_tecnico(%L, %L, '{}', '{}') $$, :'emp_a', :'encargado'),
  '22023', null, 'Solo se cargan especialidades a técnicos');
select throws_ok(
  format($$ insert into public.tecnico_locales (empresa_id, usuario_id, local_id) values (%L, %L, %L) $$,
         :'emp_a', :'tecnico2', :'palermo'),
  '42501', null, 'Los locales del técnico no se cargan directo en la tabla');

-- Turnos.
insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
  values (:'emp_a', :'tecnico', 'trabajo', '2026-12-07 08:00-03', '2026-12-07 16:00-03') returning id as turno1 \gset
select throws_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'guardia_activa', '2026-12-07 15:00-03', '2026-12-07 23:00-03') $$, :'emp_a', :'tecnico'),
  '23514', 'Ese horario se pisa con otro turno de la misma persona.', 'Dos turnos de la misma persona no se pisan');
select lives_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'guardia_activa', '2026-12-07 16:00-03', '2026-12-07 23:00-03') $$, :'emp_a', :'tecnico'),
  'Un turno puede empezar justo cuando termina otro');
insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
  values (:'emp_a', :'tecnico2', 'franco', '2026-12-12 00:00-03', '2026-12-13 00:00-03');
select lives_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'guardia_pasiva', '2026-12-12 08:00-03', '2026-12-12 20:00-03') $$, :'emp_a', :'tecnico2'),
  'Una guardia pasiva puede caer en un franco');
select throws_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'trabajo', '2026-12-08 10:00-03', '2026-12-08 09:00-03') $$, :'emp_a', :'tecnico'),
  '23514', null, 'El fin tiene que ser después del inicio');
select throws_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'trabajo', '2026-12-08 08:00-03', '2026-12-08 16:00-03') $$, :'emp_a', :'admin_b'),
  '23514', 'La persona no es de la empresa.', 'No se cargan turnos a personas de otra empresa');
select throws_ok(
  format($$ update public.turnos set fin = '2026-12-07 17:00-03', version = 1 where id = %L $$, :'turno1'),
  '23514', null, 'Al editar también se controla que no se pise');
select lives_ok(
  format($$ update public.turnos set fin = '2026-12-07 15:00-03', version = 1 where id = %L $$, :'turno1'),
  'Se puede acortar un turno');
reset role;

-- El técnico ve solo sus turnos y su perfil.
select pruebas.como(:'tecnico');
set local role authenticated;
-- ADR 147: el borrador lo ve quien arma los turnos; el técnico ve lo publicado (sus 2 turnos).
select is((select count(*)::int from public.turnos), 0, 'El técnico no ve el borrador de turnos');
select is((select count(*)::int from public.turnos_publicados), 0, 'Sin publicar, el técnico no ve turnos');
select is((select count(*)::int from public.tecnico_locales), 2, 'El técnico ve sus locales');
select results_eq(
  format($$ select id from public.personal_empresa(%L) $$, :'emp_a'),
  format($$ values (%L::uuid) $$, :'tecnico'),
  'Sin permisos de equipo, el técnico solo se ve a sí mismo en el personal');
select throws_ok(
  format($$ insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
            values (%L, %L, 'vacaciones', '2027-01-02 00:00-03', '2027-01-16 00:00-03') $$, :'emp_a', :'tecnico'),
  '42501', null, 'El técnico no se carga turnos');
select throws_ok(
  format($$ select public.guardar_perfil_tecnico(%L, %L, '{}', '{}') $$, :'emp_a', :'tecnico'),
  '42501', null, 'El técnico no cambia sus especialidades');
reset role;

select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.tecnico_especialidades), 0, 'Un técnico no ve las especialidades de otro');
reset role;

-- Aislamiento entre empresas.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.turnos), 0, 'La empresa B no ve los turnos de la A');
select is((select count(*)::int from public.personal_empresa(:'emp_a')), 0, 'La empresa B no ve el personal de la A');
select is((select count(*)::int from public.tecnico_especialidades) + (select count(*)::int from public.tecnico_locales), 0,
  'La empresa B no ve especialidades ni locales de técnicos de la A');
reset role;

select * from finish();
rollback;
