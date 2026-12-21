begin;
\ir ../helpers/comunes.psql
select plan(14);

-- ADR 121: resumen del inicio de la app, mis turnos y mis locales. Siempre de la persona de la sesión.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tec1', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.locales (id, empresa_id, nombre, direccion) values
  ('a0000000-0000-4000-8000-000000000001', :'emp_a', 'Palermo', 'Santa Fe 1'),
  ('a0000000-0000-4000-8000-000000000002', :'emp_a', 'Belgrano', 'Cabildo 2'),
  ('b0000000-0000-4000-8000-000000000001', :'emp_b', 'Ajeno', 'Otra 3');
insert into public.tecnico_locales (empresa_id, usuario_id, local_id) values
  (:'emp_a', :'tec1', 'a0000000-0000-4000-8000-000000000001'),
  (:'emp_a', :'tec2', 'a0000000-0000-4000-8000-000000000002');
insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo) values
  (:'emp_a', :'tec1', 'ot.asignada', 'Uno'), (:'emp_a', :'tec1', 'ot.asignada', 'Dos'), (:'emp_a', :'tec2', 'ot.asignada', 'Del otro');
select id as manana from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'M' \gset
select pruebas.como(:'admin_a');
set local role authenticated;
select public.asignar_ficha_turno(:'emp_a', :'tec1', privado.hoy_ar(), :'manana');
select public.asignar_ficha_turno(:'emp_a', :'tec2', privado.hoy_ar() + 1, :'manana');
-- La app muestra lo publicado (ADR 147): publicar suma un aviso "Ya están tus turnos" a cada uno.
select public.publicar_turnos(:'emp_a');
reset role;

select pruebas.como(:'tec1');
set local role authenticated;
select is((public.resumen_app(:'emp_a') ->> 'avisos')::int, 3, 'Cuenta solo mis avisos sin leer (también el de turnos publicados)');
select is((public.resumen_app(:'emp_a') ->> 'locales')::int, 1, 'Cuenta solo mis locales');
select is(public.resumen_app(:'emp_a') -> 'turno_hoy' ->> 'nombre', 'Mañana', 'Trae mi turno de hoy con el nombre de la ficha');
select is(public.resumen_app(:'emp_a') -> 'turno_hoy' ->> 'color' is not null, true, 'El turno de hoy trae el color de la ficha');
select is((select count(*)::int from public.mis_turnos(:'emp_a', privado.hoy_ar(), privado.hoy_ar() + 7)), 1,
  'Mis turnos trae solo los míos (no el del compañero)');
select is((select nombre from public.mis_locales(:'emp_a')), 'Palermo', 'Mis locales trae solo los míos');
select throws_ok(format($$ select public.mis_turnos(%L, '2026-01-01', '2026-06-01') $$, :'emp_a'), '22023', null,
  'No se piden más de 62 días');
select throws_ok(format($$ select public.resumen_app(%L) $$, :'emp_b'), '42501', null, 'No ve el resumen de otra empresa');
select throws_ok(format($$ select public.mis_turnos(%L, '2026-01-01', '2026-01-02') $$, :'emp_b'), '42501', null,
  'No ve turnos de otra empresa');
select is((select count(*)::int from public.mis_locales(:'emp_b')), 0, 'No ve locales de otra empresa');
reset role;

select pruebas.como(:'tec2');
set local role authenticated;
select is((public.resumen_app(:'emp_a') ->> 'avisos')::int, 2, 'El otro técnico ve solo los suyos');
select is(public.resumen_app(:'emp_a') -> 'turno_hoy', 'null'::jsonb, 'Sin turno hoy, turno_hoy queda vacío');
reset role;

-- Sin sesión, nada.
select set_config('request.jwt.claims', '', true);
set local role authenticated;
select throws_ok(format($$ select public.resumen_app(%L) $$, :'emp_a'), '42501', null, 'Sin sesión no hay resumen');
select is((select count(*)::int from public.mis_locales(:'emp_a')), 0, 'Sin sesión no hay locales');
reset role;

select * from finish();
rollback;
