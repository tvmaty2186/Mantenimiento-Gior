begin;
\ir ../helpers/comunes.psql
select plan(18);

-- ADR 114: recorridas de local. Tareas relevadas → tickets; equipos elegidos → ticket y fuera de servicio.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('supervisor@a.test') as supervisor \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Pintura') returning id as pintura \gset
insert into public.equipos (empresa_id, local_id, nombre, codigo) values (:'emp_a', :'palermo', 'Freidora', 'EQ-1')
  returning id as freidora \gset
insert into public.equipos (empresa_id, local_id, nombre, codigo) values (:'emp_a', :'belgrano', 'Horno', 'EQ-2')
  returning id as horno \gset
insert into public.formularios (empresa_id, nombre, uso, borrador)
  values (:'emp_a', 'Recorrida general', 'local', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"Recorrida","campos":[
    {"id":"tareas","tipo":"tareas","etiqueta":"Tareas a programar","obligatorio":false,"config":{"max":20}},
    {"id":"equipos","tipo":"equipos_local","etiqueta":"Equipos fuera de servicio","obligatorio":false,
     "config":{"crear_tickets":true,"marcar_fuera_de_servicio":true}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'supervisor', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_sup', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

-- El supervisor inicia la recorrida en su local.
select pruebas.como(:'supervisor');
set local role authenticated;
select is((select count(*)::int from public.formularios_recorrida(:'emp_a')), 1, 'El supervisor ve los formularios de recorrida');
select throws_ok(format($$ select public.iniciar_recorrida(%L, %L) $$, :'belgrano', :'form'),
  '42501', null, 'No inicia recorridas en un local que no tiene a cargo');
select public.iniciar_recorrida(:'palermo', :'form') as ot \gset
select results_eq(format($$ select estado::text, origen::text from public.ordenes_trabajo where id = %L $$, :'ot'),
  $$ values ('en_curso', 'recorrida') $$, 'La recorrida queda en curso y marcada como recorrida');
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot'), :'supervisor'::uuid, 'Queda asignada a quien la inicia');
select id as of from public.ot_formularios where ot_id = :'ot' \gset

-- Un equipo de otro local no se acepta.
select throws_ok(
  format($$ select public.guardar_respuesta_formulario(%L, %L, false, '{}', true) $$, :'of',
         jsonb_build_object('equipos', jsonb_build_array(jsonb_build_object('equipo_id', :'horno', 'nombre', 'Horno')))),
  '23514', null, 'Un equipo de otro local no se puede elegir');

select jsonb_build_object(
  'tareas', jsonb_build_array(
    jsonb_build_object('id', 't1', 'descripcion', 'Pintar la pared del salón', 'especialidad_id', :'pintura', 'urgencia', 'baja'),
    jsonb_build_object('id', 't2', 'descripcion', 'Arreglar la puerta del baño', 'especialidad_id', null, 'urgencia', 'alta')),
  'equipos', jsonb_build_array(jsonb_build_object('equipo_id', :'freidora', 'nombre', 'Freidora', 'detalle', 'No calienta'))
) as valores \gset
select is(public.guardar_respuesta_formulario(:'of', :'valores', false, '{}', true), 1, 'Envía la recorrida');
reset role;

select results_eq(
  format($$ select titulo, area_gestion_id, urgencia::text, creado_por from public.tickets
            where respuesta_id is not null and equipo_id is null order by titulo $$),
  format($$ values ('Arreglar la puerta del baño', null::uuid, 'alta', %L::uuid),
                   ('Pintar la pared del salón', %L::uuid, 'baja', %L::uuid) $$, :'supervisor', :'pintura', :'supervisor'),
  'Cada tarea es un ticket del local, con su especialidad, urgencia y quién la relevó');
select is((select local_id from public.tickets where origen_item = 'tareas:t1'), :'palermo'::uuid, 'El ticket es del local de la recorrida');
select results_eq(
  format($$ select titulo, urgencia::text from public.tickets where equipo_id = %L $$, :'freidora'),
  $$ values ('Fuera de servicio: Freidora', 'alta') $$, 'El equipo elegido tiene su ticket');
select ok((select descripcion like 'No calienta%' from public.tickets where equipo_id = :'freidora'), 'El ticket lleva el detalle');
select is((select estado::text from public.equipos where id = :'freidora'), 'fuera_de_servicio', 'El equipo queda fuera de servicio');

-- La otra empresa no ve los tickets ni inicia recorridas en A.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tickets where empresa_id = :'emp_a'), 0, 'Admin B no ve los tickets de A');
select throws_ok(format($$ select public.iniciar_recorrida(%L, %L) $$, :'palermo', :'form'),
  '42501', null, 'Admin B no inicia recorridas en locales de A');
select is((select count(*)::int from public.formularios_recorrida(:'emp_a')), 0, 'Admin B no ve formularios de recorrida de A');
reset role;

-- Un técnico (sin recorridas.iniciar) no inicia recorridas.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.iniciar_recorrida(%L, %L) $$, :'palermo', :'form'),
  '42501', null, 'Un técnico no inicia recorridas');
reset role;

-- Si la OT se devuelve y se vuelve a enviar, los tickets no se repiten.
select pruebas.como(:'supervisor');
set local role authenticated;
select version as v from public.ordenes_trabajo where id = :'ot' \gset
select public.cambiar_estado_ot(:'ot', 'finalizada', null, :v) as v \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'ot', 'devuelta', 'Falta una tarea', :v) as v \gset
reset role;
select pruebas.como(:'supervisor');
set local role authenticated;
select public.cambiar_estado_ot(:'ot', 'en_curso', null, :v) as v \gset
select version as rv from public.respuestas_formulario where ot_formulario_id = :'of' \gset
select lives_ok(format($$ select public.guardar_respuesta_formulario(%L, %L, false, '{}', true, %s) $$, :'of', :'valores', :rv),
  'Vuelve a enviar la recorrida');
reset role;
select is((select count(*)::int from public.tickets where respuesta_id is not null), 3, 'Al reenviar no se repiten los tickets');

-- Validada la OT que repara el equipo, vuelve a estar operativo.
select pruebas.como(:'admin_a');
set local role authenticated;
select id as tk, version as tv from public.tickets where equipo_id = :'freidora' \gset
select public.convertir_ticket_en_ot(:'tk', :tv) as ot2 \gset
select version as v2 from public.ordenes_trabajo where id = :'ot2' \gset
select public.asignar_tecnicos_ot(:'ot2', array[:'tecnico']::uuid[], null, :v2) as v2 \gset
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.cambiar_estado_ot(:'ot2', 'en_curso', null, :v2) as v2 \gset
select public.cambiar_estado_ot(:'ot2', 'finalizada', null, :v2) as v2 \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'ot2', 'validada', null, :v2) as v2 \gset
reset role;
select is((select estado::text from public.equipos where id = :'freidora'), 'operativo', 'Validada la reparación, el equipo vuelve a operativo');

select * from finish();
rollback;
