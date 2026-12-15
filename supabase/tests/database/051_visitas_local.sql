begin;
\ir ../helpers/comunes.psql
select plan(16);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('tecnico.b@b.test') as tecnico_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Palermo', -34.588900, -58.430500) returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico_b', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
-- Sin posición no se marca; sin haber llegado no se sale.
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'llegada', null, null) $$, :'palermo'),
  '22023', 'Hace falta tu ubicación para este paso. Prendé el GPS y probá de nuevo.', 'Sin ubicación no se marca');
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'salida', -34.5889, -58.4305) $$, :'palermo'),
  '22023', 'No marcaste que llegaste a este local.', 'Sin llegada no hay salida');

-- Llega a ~20 m del local.
select public.marcar_visita('11111111-1111-4111-8111-111111111111', :'palermo', 'llegada', -34.588720, -58.430500, 8, now() - interval '30 minutes') ->> 'distancia_local_m' as d \gset
select is(:'d'::text, '20', 'La llegada guarda la distancia al local');
select is((select count(*)::int from public.ubicaciones_tecnico where usuario_id = :'tecnico' and origen = 'accion'), 1,
  'También queda como posición del técnico');
-- El mismo envío dos veces (sin señal) entra una sola vez.
select is((public.marcar_visita('11111111-1111-4111-8111-111111111111', :'palermo', 'llegada', -34.588720, -58.430500) ->> 'repetida')::boolean,
  true, 'Un envío repetido no duplica');
select is((select count(*)::int from public.visitas_local where usuario_id = :'tecnico'), 1, 'Hay una sola llegada');
-- Con una visita abierta no llega a otro local ni de nuevo al mismo.
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'llegada', -34.56, -58.45) $$, :'belgrano'),
  '22023', 'Primero marcá que te fuiste de Palermo.', 'Primero hay que irse');
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'llegada', -34.5889, -58.4305) $$, :'palermo'),
  '22023', 'Ya marcaste que llegaste a Palermo.', 'No llega dos veces');
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'salida', -34.56, -58.45) $$, :'belgrano'),
  '22023', 'No marcaste que llegaste a este local.', 'No sale de otro local');
-- Se va a 500 m del local.
select is(public.marcar_visita(gen_random_uuid(), :'palermo', 'salida', -34.584400, -58.430500, null, now() - interval '10 minutes') ->> 'distancia_local_m', '500',
  'La salida lejos queda anotada');
-- Local sin ubicación: se marca, sin distancia.
select ok((public.marcar_visita(gen_random_uuid(), :'belgrano', 'llegada', -34.56, -58.45) ->> 'distancia_local_m') is null,
  'En un local sin ubicación no hay distancia');
-- Evidencia: no se cambia ni se borra.
select throws_ok($$ update public.visitas_local set lat = 0 $$, '42501', null, 'No se edita');
reset role;

-- El otro técnico no ve las marcas ajenas; el administrador sí.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.visitas_local), 0, 'Un técnico no ve las visitas de otro');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.visitas_local), 3, 'El administrador ve las visitas de su empresa');
reset role;

-- Aislamiento: otra empresa no ve ni marca.
select pruebas.como(:'tecnico_b');
set local role authenticated;
select throws_ok(
  format($$ select public.marcar_visita(gen_random_uuid(), %L, 'llegada', -34.5889, -58.4305) $$, :'palermo'),
  '42501', null, 'Otra empresa no marca en el local');
select is((select count(*)::int from public.visitas_local), 0, 'Y no ve las visitas');
reset role;

select * from finish();
rollback;
