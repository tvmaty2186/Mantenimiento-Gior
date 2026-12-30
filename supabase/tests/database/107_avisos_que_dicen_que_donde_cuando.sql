-- Avisos del panel y del portal (ADR 182): el título dice qué pasó y no empieza con un código; abajo dónde y cuándo,
-- y el código al final, para que la lista lo separe.
begin;
\ir ../helpers/comunes.psql
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tomas@a.test') as tec \gset
select pruebas.crear_usuario('encargado@a.test') as enc \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
update public.usuarios set nombre = 'Tomás' where id = :'tec';

select is(privado.cuando_aviso('programada', '2026-12-31 10:00-03'), ' · 31/12 a las 10:00', 'Cuándo: día y hora');
select is(privado.cuando_aviso('programada', '2026-12-31 00:00-03'), ' · 31/12', 'Sin hora: solo el día');
select is(privado.cuando_aviso('inmediata', '2026-12-31 10:00-03'), '', 'Lo inmediato no lleva día');

-- OT nueva en el local, programada: al encargado le llega qué y, abajo, dónde, cuándo y el código.
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 12, :'palermo', 'Pierde agua la bacha', 'ticket', 'nueva', '2026-12-31 10:00-03') returning id as ot \gset
set local session_replication_role = origin;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'La freidora no calienta', null, 'media', null, null, null, null, null) as ot2 \gset
reset role;
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot2' and usuario_id = :'enc' and tipo = 'local.ot_nueva'),
  'Trabajo nuevo: La freidora no calienta/Palermo · OT-' || lpad((select numero::text from public.ordenes_trabajo where id = :'ot2'), 6, '0'),
  'Trabajo nuevo: qué arriba, dónde y el código abajo');

-- Técnico asignado: a quién mandamos y para qué; abajo, dónde y cuándo va.
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec', true);
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot' and usuario_id = :'enc' and tipo = 'local.tecnico'),
  'Asignamos a Tomás: Pierde agua la bacha/Palermo · 31/12 a las 10:00 · OT-000012', 'Técnico asignado: quién, qué, dónde y cuándo');

-- Empieza y termina (lo hace el técnico): en palabras del local.
select pruebas.como(:'tec');
select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'en_curso' where id = :'ot';
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot' and usuario_id = :'enc' and tipo = 'local.ot_estado'),
  'Empezaron: Pierde agua la bacha/Palermo · OT-000012', 'Empezaron: qué y dónde');
update public.ordenes_trabajo set estado = 'finalizada' where id = :'ot';
select ok(exists (select 1 from public.notificaciones where entidad_id = :'ot' and usuario_id = :'enc' and titulo = 'Terminaron: Pierde agua la bacha'),
  'Terminaron: la lista lo pinta de verde');
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'ot' and usuario_id = :'admin_a' and tipo = 'ot.finalizada'),
  'Para validar: Pierde agua la bacha/Palermo · OT-000012', 'Para validar: el trabajo, no el número');

-- Tickets: el título nunca empieza con el código.
select pruebas.como(:'enc');
insert into public.tickets (empresa_id, numero, local_id, titulo, creado_por) values (:'emp_a', 1, :'palermo', 'No cierra la cámara', :'enc') returning id as tk, 'TK-' || lpad(numero::text, 6, '0') as tk_cod \gset
select pruebas.como(:'admin_a');
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'tk' and usuario_id = :'admin_a' and tipo = 'ticket.nuevo'),
  'Ticket nuevo: No cierra la cámara/Palermo · ' || :'tk_cod', 'Ticket nuevo: qué y dónde');
select set_config('app.cambio_estado_ticket', 'si', true);
update public.tickets set estado = 'en_revision' where id = :'tk';
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'tk' and usuario_id = :'enc' and tipo = 'ticket.estado'),
  'En revisión: No cierra la cámara/Palermo · ' || :'tk_cod', 'Al encargado: cómo va su pedido');
insert into public.ticket_mensajes (empresa_id, ticket_id, autor_id, autor_tipo, texto) values (:'emp_a', :'tk', :'admin_a', 'usuario', 'Mañana va alguien');
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'tk' and usuario_id = :'enc' and tipo = 'ticket.mensaje'),
  'Te respondieron: No cierra la cámara/Mañana va alguien · ' || :'tk_cod', 'Mensaje: de qué pedido y qué dice');

select is((select count(*)::int from public.notificaciones where titulo ~ '^[A-Z]{2,4}-\d'), 0, 'Ningún aviso empieza con un código');

select * from finish();
rollback;
