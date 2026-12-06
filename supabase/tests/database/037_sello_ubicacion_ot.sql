begin;
\ir ../helpers/comunes.psql
select plan(11);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico.b@b.test') as tecnico_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Palermo', -34.588900, -58.430500) returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora no calienta', null, 'alta', null, null, null,
  array[]::uuid[], array[]::uuid[]) as ot \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1);
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico_b', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));
reset role;

-- Sin posición no se inicia desde la app.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(
  format($$ select public.cambiar_estado_ot_app(%L, 'en_curso', null, 2, null, null) $$, :'ot'),
  '22023', 'Hace falta tu ubicación para este paso. Prendé el GPS y probá de nuevo.', 'Sin ubicación no se inicia');
select throws_ok(
  format($$ select public.cambiar_estado_ot_app(%L, 'validada', null, 2, -34.5889, -58.4305) $$, :'ot'),
  '22023', null, 'Desde la app no se valida');

-- Con posición: inicia a ~20 m del local y queda en el historial.
select is(public.cambiar_estado_ot_app(:'ot', 'en_curso', null, 2, -34.588720, -58.430500, 8), 3, 'Inicia con la ubicación');
select results_eq(
  format($$ select estado_nuevo::text, lat, lng, precision_m, distancia_local_m from public.ot_historial
            where ot_id = %L and estado_nuevo = 'en_curso' $$, :'ot'),
  $$ values ('en_curso', -34.588720::numeric(9,6), -58.430500::numeric(9,6), 8.0::numeric(7,1), 20) $$,
  'El historial guarda la posición, la precisión y la distancia al local');
select is((select count(*)::int from public.ubicaciones_tecnico where usuario_id = :'tecnico' and origen = 'accion'), 1,
  'También queda como posición del técnico');

-- Pausar exige motivo igual que en el panel; finalizar lejos del local queda anotado.
select throws_ok(
  format($$ select public.cambiar_estado_ot_app(%L, 'pausada', '', 3, -34.5889, -58.4305) $$, :'ot'),
  '22023', null, 'Pausar sigue pidiendo motivo');
select is(public.cambiar_estado_ot_app(:'ot', 'finalizada', null, 3, -34.584400, -58.430500), 4, 'Finaliza');
select is((select distancia_local_m from public.ot_historial where ot_id = :'ot' and estado_nuevo = 'finalizada'), 500,
  'Finalizó a 500 m del local');
reset role;

-- El cambio desde el panel (sin app) sigue igual y sin posición.
select is((select count(*)::int from public.ot_historial where ot_id = :'ot' and lat is null), 2,
  'Creada y asignada quedan sin posición');

-- Aislamiento: el técnico de otra empresa no puede tocar la OT.
select pruebas.como(:'tecnico_b');
set local role authenticated;
select throws_ok(
  format($$ select public.cambiar_estado_ot_app(%L, 'en_curso', null, 4, -34.5889, -58.4305) $$, :'ot'),
  '42501', null, 'Otra empresa no cambia la OT');
select is((select count(*)::int from public.ot_historial), 0, 'Y no ve su historial');
reset role;

select * from finish();
rollback;
