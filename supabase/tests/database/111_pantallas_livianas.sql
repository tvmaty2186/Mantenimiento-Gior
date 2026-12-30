begin;
\ir ../helpers/comunes.psql

-- ADR 185: la última recorrida de cada local y la última OT terminada de cada técnico, con los permisos de quien pregunta.
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('gerente@a.test') as gerente \gset
select pruebas.crear_usuario('gerente@b.test') as gerente_b \gset
select pruebas.crear_usuario('regional@a.test') as regional \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'gerente') as a \gset
select public.crear_empresa('Empresa B', :'gerente_b') as b \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id, activo) values
  (:'regional', :'a', pruebas.rol(:'a', 'Coordinador regional'), true),
  (:'tec1', :'a', pruebas.rol(:'a', 'Técnico'), true),
  (:'tec2', :'a', pruebas.rol(:'a', 'Técnico'), true);
insert into public.locales (empresa_id, nombre) values (:'a', 'A1'), (:'a', 'A2'), (:'b', 'B1');
select id as a1 from public.locales where nombre = 'A1' \gset
select id as a2 from public.locales where nombre = 'A2' \gset
select id as b1 from public.locales where nombre = 'B1' \gset
insert into public.membresia_locales (membresia_id, local_id)
  select m.id, :'a1' from public.membresias m where m.usuario_id = :'regional';

set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, tipo, origen, local_id, titulo, estado, creado_en, finalizada_en) values
  (:'a', 9001, 'correctiva', 'recorrida', :'a1', 'r1', 'validada', '2026-01-01 10:00+00', '2026-01-02 10:00+00'),
  (:'a', 9002, 'correctiva', 'recorrida', :'a1', 'r2', 'validada', '2026-02-01 10:00+00', '2026-02-02 10:00+00'),
  (:'a', 9003, 'correctiva', 'recorrida', :'a1', 'r3 cancelada', 'cancelada', '2026-03-01 10:00+00', '2026-03-02 10:00+00'),
  (:'a', 9004, 'correctiva', 'manual', :'a2', 'no es recorrida', 'asignada', '2026-04-01 10:00+00', null),
  (:'a', 9005, 'correctiva', 'manual', :'a2', 'terminada', 'finalizada', '2026-05-01 10:00+00', '2026-05-02 10:00+00'),
  (:'b', 9001, 'correctiva', 'recorrida', :'b1', 'de otra empresa', 'validada', '2026-06-01 10:00+00', '2026-06-02 10:00+00');
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
  select o.empresa_id, o.id, case when o.titulo = 'terminada' then :'tec2'::uuid else :'tec1'::uuid end, true from public.ordenes_trabajo o where o.empresa_id = :'a';
set local session_replication_role = origin;

select pruebas.como(:'gerente');
set local role authenticated;
select is((public.ultimas_recorridas(:'a') ->> :'a1')::timestamptz, '2026-02-01 10:00+00'::timestamptz, 'La última recorrida del local, sin contar la cancelada');
select is(public.ultimas_recorridas(:'a') ? :'a2', false, 'Un local sin recorridas no aparece');
select is((public.ultimas_terminadas(:'a') ->> :'tec1')::timestamptz, '2026-02-02 10:00+00'::timestamptz, 'La última terminada del técnico 1');
select is((public.ultimas_terminadas(:'a') ->> :'tec2')::timestamptz, '2026-05-02 10:00+00'::timestamptz, 'La última terminada del técnico 2');
select is(public.ultimas_recorridas(:'b'), '{}'::jsonb, 'De otra empresa no se ve nada');
select is(public.ultimas_terminadas(:'b'), '{}'::jsonb, 'De otra empresa no se ven terminadas');
reset role;

select pruebas.como(:'regional');
set local role authenticated;
select is(public.ultimas_recorridas(:'a') ? :'a1', true, 'El regional ve la recorrida de su local');
select is(public.ultimas_terminadas(:'a') ? :'tec2', false, 'El regional no ve lo terminado en un local que no es suyo');
reset role;

select pruebas.como(:'gerente_b');
set local role authenticated;
select is(public.ultimas_recorridas(:'a'), '{}'::jsonb, 'La empresa B no ve las recorridas de A');
reset role;

select is(has_function_privilege('anon', 'public.ultimas_recorridas(uuid)', 'execute'), false, 'Sin entrar no se puede preguntar');
select is(has_function_privilege('authenticated', 'privado.limpiar_registro_tareas()', 'execute'), false, 'La limpieza solo la corre la base');
select ok(privado.limpiar_registro_tareas() >= 0, 'La limpieza no falla');

select * from finish();
rollback;
