begin;
\ir ../helpers/comunes.psql
select plan(16);

-- ADR 149: el técnico finaliza la OT con su cierre (comentario, materiales usados, firma del local o motivo y su firma).
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Palermo', -34.588900, -58.430500) returning id as palermo \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Control', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Anda?","obligatorio":true,"config":{}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora', null, 'alta', null, null, null, null, array[:'form']::uuid[]) as ot \gset
select id as of from public.ot_formularios where ot_id = :'ot' \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1);
reset role;
set local session_replication_role = replica;
update public.ordenes_trabajo set creado_en = now() - interval '2 hours' where id = :'ot';
set local session_replication_role = origin;

-- Un pedido de la OT con una entrega ya firmada (cargado directo: acá se prueba el cierre).
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.6, -58.4) returning id as sitio \gset
insert into public.solicitudes (empresa_id, numero, categoria, solicitante_id, para_usuario_id, local_id, ot_id, motivo)
  values (:'emp_a', 1, 'insumo', :'tecnico', :'tecnico', :'palermo', :'ot', 'Para la freidora') returning id as sol \gset
insert into public.solicitud_items (empresa_id, solicitud_id, descripcion, unidad, cantidad)
  values (:'emp_a', :'sol', 'Cinta aisladora', 'u', 6) returning id as item \gset
insert into public.entregas_programadas (empresa_id, numero, tecnico_id, sitio_id, estado, entregada_en)
  values (:'emp_a', 1, :'tecnico', :'sitio', 'entregada', now()) returning id as entrega \gset
insert into public.solicitud_entregas (empresa_id, solicitud_id, item_id, entrega_id, cantidad)
  values (:'emp_a', :'sol', :'item', :'entrega', 4);

select '[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60]],[[100,100],[110,110],[120,120],[130,130],[140,140]]]' as firma \gset
select format('{"comentario":"Cambié el termostato","firma_tecnico":%s,"materiales":[{"solicitud_item_id":"%s","descripcion":"Cinta aisladora","unidad":"u","cantidad":2},{"descripcion":"Precinto","cantidad":5}],"firma_local":{"nombre":"Damián","conforme":true,"firma":%s}}',
  :'firma', :'item', :'firma') as cierre \gset

select pruebas.como(:'tecnico');
set local role authenticated;
select results_eq(
  format($$ select descripcion, entregado from public.materiales_entregados_ot(%L) $$, :'ot'),
  $$ values ('Cinta aisladora'::text, 4::numeric) $$, 'Ve lo que le entregaron para la OT');
select public.cambiar_estado_ot(:'ot', 'en_curso', null, 2) as v \gset

select is(public.finalizar_ot_app(gen_random_uuid(), :'ot', :'cierre', -34.5887, -58.4305, 8, false, now()) ->> 'mensaje',
  'Falta completar y mandar los formularios de la OT.', 'Sin mandar el formulario no finaliza');
select public.guardar_respuesta_formulario(:'of', '{"c1": true}', false, '{}', true);

select is(public.finalizar_ot_app(gen_random_uuid(), :'ot',
  (:'cierre')::jsonb - 'firma_tecnico', -34.5887, -58.4305, 8, false, now()) ->> 'mensaje',
  'Falta tu firma.', 'Sin la firma del técnico no finaliza');
select is(public.finalizar_ot_app(gen_random_uuid(), :'ot',
  (:'cierre')::jsonb - 'firma_local', -34.5887, -58.4305, 8, false, now()) ->> 'mensaje',
  'Falta la firma del local o contar por qué no firmó nadie.', 'Sin firma del local ni motivo no finaliza');
select is(public.finalizar_ot_app(gen_random_uuid(), :'ot',
  jsonb_set(:'cierre'::jsonb, '{materiales,1,cantidad}', '0'), -34.5887, -58.4305, 8, false, now()) ->> 'estado',
  'rechazada', 'Una cantidad en cero se rechaza');
select is((select count(*)::int from public.cierres_ot where ot_id = :'ot'), 0, 'Lo rechazado no deja nada guardado');

select gen_random_uuid() as op \gset
select is(public.finalizar_ot_app(:'op', :'ot', :'cierre', -34.5887, -58.4305, 8, false, now() - interval '3 minutes') ->> 'estado',
  'aplicada', 'Finaliza con todo');
select is(public.finalizar_ot_app(:'op', :'ot', :'cierre', -34.5887, -58.4305, 8, false, now()) ->> 'estado',
  'aplicada', 'Si llega dos veces devuelve lo mismo');
select is((select count(*)::int from public.cierres_ot where ot_id = :'ot'), 1, 'Y guarda un solo cierre');
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'finalizada', 'La OT queda finalizada');
select results_eq(
  format($$ select c.comentario, f.nombre_firmante, f.conforme, c.motivo_sin_firma from public.cierres_ot c
            join public.conformidades f on f.id = c.conformidad_id where c.ot_id = %L $$, :'ot'),
  $$ values ('Cambié el termostato'::text, 'Damián'::text, true, null::text) $$, 'Con el comentario y la firma del local');
select results_eq(
  format($$ select descripcion, unidad, cantidad, solicitud_item_id is not null from public.ot_materiales_usados where ot_id = %L order by orden $$, :'ot'),
  $$ values ('Cinta aisladora'::text, 'u'::text, 2.00::numeric, true), ('Precinto', 'u', 5.00, false) $$,
  'Y los materiales usados: de lo entregado y escritos a mano');
select throws_ok(
  format($$ update public.cierres_ot set comentario = 'otro' where ot_id = %L $$, :'ot'),
  '42501', null, 'El cierre no se cambia');
reset role;

-- Otro técnico de la empresa, sin estar asignado, no finaliza; otra empresa no ve nada.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is(public.finalizar_ot_app(gen_random_uuid(), :'ot', :'cierre', -34.5887, -58.4305, 8, false, now()) ->> 'estado',
  'rechazada', 'Un técnico no asignado no finaliza');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.cierres_ot), 0, 'Otra empresa no ve los cierres');
select is((select count(*)::int from public.ot_materiales_usados), 0, 'Ni los materiales usados');
reset role;

select * from finish();
rollback;
