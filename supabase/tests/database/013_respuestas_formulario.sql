begin;
\ir ../helpers/comunes.psql
select plan(16);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Control', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Anda?","obligatorio":true,"config":{}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Cámara', null, 'media', null, null, null, null, array[:'form']::uuid[]) as ot \gset
select id as of from public.ot_formularios where ot_id = :'ot' \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1) as v \gset
reset role;

-- El técnico asignado completa el formulario con la OT en curso.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '{}', false, '{}', false) $$, :'of'),
  '22023', 'Los formularios se completan con la OT en curso.', 'Con la OT asignada todavía no se completa');
select public.cambiar_estado_ot(:'ot', 'en_curso', null, :v) as v \gset
select is(public.guardar_respuesta_formulario(:'of', '{"c1": false}', true, '{c1}', false), 1, 'Guarda un borrador');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '{}', false, '{}', false, 7) $$, :'of'),
  '40001', null, 'Guardar con una versión vieja da conflicto');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '[1]', false, '{}', false, 1) $$, :'of'),
  '22023', null, 'Los valores tienen que ser un objeto');
select throws_ok(
  format($$ select public.cambiar_estado_ot(%L, 'finalizada', null, %s) $$, :'ot', :v),
  '22023', 'Completá y enviá los formularios de la OT antes de finalizarla.', 'No finaliza con el formulario sin enviar');
select throws_ok(
  format($$ update public.respuestas_formulario set valores = '{}' where ot_id = %L $$, :'ot'),
  '42501', null, 'La respuesta no se edita con un UPDATE directo');
select is(public.guardar_respuesta_formulario(:'of', '{"c1": true}', false, '{}', true, 1), 2, 'Envía el formulario');
select results_eq(
  format($$ select estado::text, enviada_por, (valores->>'c1') from public.respuestas_formulario where ot_formulario_id = %L $$, :'of'),
  format($$ values ('enviada', %L::uuid, 'true') $$, :'tecnico'),
  'Queda enviada, con quién la envió y sus valores');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '{}', false, '{}', false, 2) $$, :'of'),
  '22023', 'Este formulario ya se envió.', 'Una respuesta enviada no se cambia');
select lives_ok(format($$ select public.cambiar_estado_ot(%L, 'finalizada', null, %s) $$, :'ot', :v), 'Con todo enviado, finaliza');
reset role;

select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.respuestas_formulario), 0, 'Otro técnico no ve respuestas de OT ajenas');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '{}', false, '{}', false) $$, :'of'),
  '42501', null, 'Ni las puede completar');
reset role;

-- El coordinador ve la respuesta y, si devuelve la OT, vuelve a borrador.
select pruebas.como(:'coord');
set local role authenticated;
select is((select count(*)::int from public.respuestas_formulario where ot_id = :'ot'), 1, 'El coordinador ve la respuesta');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, '{}', false, '{}', false, 2) $$, :'of'),
  '42501', null, 'El coordinador no completa formularios de técnicos');
select public.cambiar_estado_ot(:'ot', 'devuelta', 'Falta la temperatura', (select version from public.ordenes_trabajo where id = :'ot')) as v \gset
select results_eq(
  format($$ select estado::text, enviada_en is null from public.respuestas_formulario where ot_formulario_id = %L $$, :'of'),
  $$ values ('borrador', true) $$,
  'Al devolver la OT la respuesta vuelve a borrador');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.respuestas_formulario), 0, 'La empresa B no ve respuestas de la A');
reset role;

select * from finish();
rollback;
