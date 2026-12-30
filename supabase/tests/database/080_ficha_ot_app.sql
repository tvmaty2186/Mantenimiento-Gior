begin;
\ir ../helpers/comunes.psql
select plan(12);

-- ADR 138: la ficha de la OT en la app y los mensajes entre el técnico y el local.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

-- El local reporta con un video.
select pruebas.como(:'enc');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo, sintomas, peligros, contacto_nombre, contacto_telefono)
  values (:'emp_a', :'palermo', 'Cámara – No enfría', array['no_enfria'], array['agua_electricidad'], 'Ana', '11 4567-8901')
  returning id as tk \gset
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.mp4') as ruta \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'ticket', :'tk', :'ruta', 'camara.mp4', 'video/mp4', 5000000, repeat('a', 64));
reset role;

-- Administración lo pasa a OT y se la asigna al técnico.
select pruebas.como(:'admin_a');
set local role authenticated;
select version as tv from public.tickets where id = :'tk' \gset
select public.convertir_ticket_en_ot(:'tk', :tv) as ot \gset
select version as v from public.ordenes_trabajo where id = :'ot' \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tec']::uuid[], null, :v);
-- Un comentario interno de administración (el técnico no lo ve, igual que en el panel).
insert into public.ot_comentarios (empresa_id, ot_id, texto, interno) values (:'emp_a', :'ot', 'Ojo con el presupuesto', true);
insert into public.ot_comentarios (empresa_id, ot_id, texto, interno) values (:'emp_a', :'ot', 'Llevá la escalera', false);
reset role;

select pruebas.como(:'tec');
set local role authenticated;
select is((select jsonb_array_length(public.ficha_ot_app(:'ot') -> 'tecnicos')), 1, 'La ficha trae los técnicos de la OT');
select is((select public.ficha_ot_app(:'ot') -> 'comentarios' -> 0 ->> 'texto'), 'Llevá la escalera', 'Y los comentarios que no son internos');
select is((select jsonb_array_length(public.ficha_ot_app(:'ot') -> 'comentarios')), 1, 'Sin el comentario interno');
select is((select public.ficha_ot_app(:'ot') ->> 'ticket_id'), :'tk', 'Y de qué pedido salió');
select lives_ok(format($$insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'Voy para allá')$$, :'emp_a', :'tk'),
  'El técnico le escribe al local en el pedido de su OT');
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.jpg') as foto \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'foto');
select lives_ok(format($$insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'ticket', %L, %L, 'arreglo.jpg', 'image/jpeg', 1000, repeat('b', 64))$$, :'emp_a', :'tk', :'foto'),
  'Y le manda una foto al pedido');
select is((select count(*)::int from public.tickets), 0, 'Sigue sin ver los pedidos en general');
reset role;

select is((select count(*)::int from public.notificaciones where usuario_id = :'enc' and titulo like 'Te respondieron: %' and cuerpo like '% · TK-%'), 1,
  'Al encargado le llega el mensaje del técnico');

select pruebas.como(:'enc');
set local role authenticated;
insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (:'emp_a', :'tk', 'Te esperamos');
select is((select count(*)::int from public.archivos where entidad = 'ticket' and entidad_id = :'tk'), 2, 'El encargado ve la foto del técnico');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec' and titulo like 'El local escribió: %' and cuerpo like '% · TK-%'), 1,
  'Al técnico le llega lo que escribió el local');

select pruebas.como(:'tec2');
set local role authenticated;
select is(public.ficha_ot_app(:'ot'), null, 'Otro técnico no ve la ficha');
select is((select count(*)::int from public.ticket_mensajes), 0, 'Ni los mensajes del pedido');
reset role;

select * from finish();
rollback;
