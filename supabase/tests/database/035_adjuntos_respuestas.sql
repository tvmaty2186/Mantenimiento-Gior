begin;
\ir ../helpers/comunes.psql
select plan(5);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Con foto', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"f1","tipo":"imagen","etiqueta":"Foto","obligatorio":true,"config":{"max":5,"origen":["camara"]}},{"id":"fi","tipo":"firma","etiqueta":"Firma","obligatorio":false,"config":{}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Cámara', null, 'media', null, null, null, null, array[:'form']::uuid[]) as ot \gset
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Otra', null, 'media', null, null, null, null, null) as ot2 \gset
select id as of from public.ot_formularios where ot_id = :'ot' \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1) as v \gset
select public.asignar_tecnicos_ot(:'ot2', array[:'tecnico']::uuid[], null, 1);
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select public.cambiar_estado_ot(:'ot', 'en_curso', null, :v) as v \gset
-- Foto subida a ESTA OT y foto de OTRA OT.
select (:'emp_a' || '/orden/' || :'ot' || '/' || gen_random_uuid() || '.jpg') as ruta1 \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta1');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'orden', :'ot', :'ruta1', 'foto.jpg', 'image/jpeg', 100, repeat('a', 64)) returning id as foto \gset
select (:'emp_a' || '/orden/' || :'ot2' || '/' || gen_random_uuid() || '.png') as ruta2 \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta2');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'orden', :'ot2', :'ruta2', 'firma.png', 'image/png', 100, repeat('b', 64)) returning id as ajena \gset

select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, %L, false, '{}', false) $$, :'of',
         jsonb_build_object('f1', jsonb_build_array(jsonb_build_object('adjunto_id', gen_random_uuid())))),
  '22023', 'Hay una foto, firma o archivo que no es de esta OT. Volvé a cargarlo.', 'Un adjunto inventado no se acepta');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, %L, false, '{}', false) $$, :'of',
         jsonb_build_object('fi', jsonb_build_object('adjunto_id', :'ajena'))),
  '22023', null, 'Una firma de otra OT no se acepta');
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, %L, false, '{}', false) $$, :'of',
         jsonb_build_object('f1', jsonb_build_array(jsonb_build_object('adjunto_id', 'prueba')))),
  '22023', null, 'Un identificador que no es de un archivo no se acepta');
select is(
  public.guardar_respuesta_formulario(:'of', jsonb_build_object('f1', jsonb_build_array(jsonb_build_object('adjunto_id', :'foto', 'nombre', 'foto.jpg'))), false, '{}', true),
  1, 'La foto de la misma OT se acepta y se envía');
select results_eq(
  format($$ select valores->'f1'->0->>'adjunto_id' from public.respuestas_formulario where ot_formulario_id = %L $$, :'of'),
  format($$ values (%L) $$, :'foto'),
  'Queda guardada la referencia al archivo');
reset role;

select * from finish();
rollback;
