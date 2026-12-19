begin;
\ir ../helpers/comunes.psql
select plan(23);

-- ADR 125: técnico y día de la visita desde el pedido, y avisos al navegador del celular (Web Push).
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('enc2@a.test') as enc2 \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc2', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo'), (:'m_enc2', :'belgrano');
update public.usuarios set nombre = 'Juan', apellido = 'Pérez' where id = :'tec';

-- Datos armados a mano (sin los disparadores que fijan estado y número).
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 901, :'palermo', 'Freidora', 'ticket', 'asignada', '2026-12-22 10:00-03') returning id as ot \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec', true);
insert into public.tickets (empresa_id, numero, local_id, titulo, urgencia, ot_id, estado, creado_por)
  values (:'emp_a', 1, :'palermo', 'Freidora no calienta', 'alta', :'ot', 'convertido_en_ot', :'enc') returning id as t1 \gset
insert into public.tickets (empresa_id, numero, local_id, titulo, urgencia, creado_por)
  values (:'emp_a', 2, :'palermo', 'Puerta', 'baja', :'enc') returning id as t2 \gset
set local session_replication_role = origin;

-- Visita del pedido.
select pruebas.como(:'enc');
set local role authenticated;
select results_eq(format($$ select ot_numero, estado::text, tecnicos from public.visita_del_pedido(%L) $$, :'t1'),
  $$ values (901::bigint, 'asignada', array['Juan Pérez']) $$, 'El encargado ve el técnico de su pedido');
select is((select programada_para from public.visita_del_pedido(:'t1')), '2026-12-22 10:00-03'::timestamptz, 'Y el día programado');
select is((select count(*)::int from public.visita_del_pedido(:'t2')), 0, 'Pedido sin OT: sin visita');
reset role;
select pruebas.como(:'enc2');
set local role authenticated;
select is((select count(*)::int from public.visita_del_pedido(:'t1')), 0, 'El encargado de otro local no la ve');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.visita_del_pedido(:'t1')), 0, 'Otra empresa no la ve');
reset role;
set local session_replication_role = replica;
update public.ordenes_trabajo set estado = 'cancelada' where id = :'ot';
set local session_replication_role = origin;
select pruebas.como(:'enc');
set local role authenticated;
select is((select count(*)::int from public.visita_del_pedido(:'t1')), 0, 'OT cancelada: sin visita');
reset role;

-- Suscripciones.
\set ep1 'https://fcm.googleapis.com/fcm/send/abc123'
\set clave_p 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'
select pruebas.como(:'enc');
set local role authenticated;
select lives_ok(format($$ select public.registrar_suscripcion_web(%L, %L, %L, 'tBHItJI5svbpez7KI4CCXg') $$, :'emp_a', :'ep1', :'clave_p'),
  'El encargado registra su navegador');
select throws_ok(format($$ select public.registrar_suscripcion_web(%L, 'http://inseguro/x', %L, 'tBHItJI5svbpez7KI4CCXg') $$, :'emp_a', :'clave_p'),
  '22023', null, 'Solo direcciones https');
select throws_ok(format($$ select public.registrar_suscripcion_web(%L, %L, %L, 'tBHItJI5svbpez7KI4CCXg') $$, :'emp_b', :'ep1', :'clave_p'),
  '42501', null, 'No se registra en otra empresa');
select throws_ok($$ insert into public.suscripciones_avisos_web (empresa_id, usuario_id, endpoint, p256dh, auth)
  values (gen_random_uuid(), gen_random_uuid(), 'https://x/y', 'a', 'b') $$, '42501', null, 'No se escribe la tabla directo');
select is((select count(*)::int from public.suscripciones_avisos_web), 1, 'Ve su suscripción');
reset role;
select pruebas.como(:'enc2');
set local role authenticated;
select is((select count(*)::int from public.suscripciones_avisos_web), 0, 'No ve las de otro');
reset role;

-- Envío: sin secretos no sale nada; con secretos, un pedido a la Edge Function.
delete from net.pedidos_prueba;
insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo) values (:'emp_a', :'enc', 'ticket.estado', 'Sin secretos');
select is((select count(*)::int from net.pedidos_prueba), 0, 'Sin los secretos no se manda');
insert into vault.decrypted_secrets (name, decrypted_secret) values
  ('avisos_web_url', 'https://ejemplo.test/functions/v1/avisos-web'), ('avisos_web_clave', 'clave-de-prueba');
\set pub 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'
select pruebas.como(:'enc');
set local role authenticated;
select is(public.clave_publica_avisos_web(), null, 'Sin claves VAPID todavía, sin clave pública');
reset role;
set local role service_role;
select throws_ok(format($$ select public.guardar_vapid_web('otra', %L, %L) $$, :'pub', repeat('a', 43)), '42501', null,
  'Las claves VAPID se guardan solo con la clave compartida');
select is(public.guardar_vapid_web('clave-de-prueba', :'pub', repeat('a', 43)), :'pub', 'La función guarda las claves VAPID');
select is(public.guardar_vapid_web('clave-de-prueba', repeat('b', 87), repeat('c', 43)), :'pub', 'Si ya hay, no las cambia');
reset role;
select pruebas.como(:'enc');
set local role authenticated;
select is(public.clave_publica_avisos_web(), :'pub', 'El navegador recibe la clave pública');
reset role;
insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo) values (:'emp_a', :'enc', 'ticket.estado', 'Con secretos')
  returning id as n1 \gset
insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo) values (:'emp_a', :'enc2', 'ticket.estado', 'Sin navegador');
select results_eq($$ select url, headers ->> 'x-gior-clave' from net.pedidos_prueba $$,
  $$ values ('https://ejemplo.test/functions/v1/avisos-web', 'clave-de-prueba') $$, 'Pide el envío solo para quien tiene navegador');

-- Lo que lee la Edge Function (service_role con la clave).
set local role service_role;
select throws_ok(format($$ select public.aviso_web_para_enviar('otra', %L) $$, :'n1'), '42501', null, 'Con otra clave no');
select is(jsonb_array_length(public.aviso_web_para_enviar('clave-de-prueba', :'n1') -> 'suscripciones'), 1, 'Trae los navegadores de la persona');
select is(public.aviso_web_para_enviar('clave-de-prueba', :'n1') ->> 'url', '/admin/avisos/ir/' || :'n1', 'Abre el aviso');
reset role;
select pruebas.como(:'enc');
set local role authenticated;
select throws_ok(format($$ select public.aviso_web_para_enviar('clave-de-prueba', %L) $$, :'n1'), '42501', null,
  'Un usuario no lee los datos de envío');
reset role;

select * from finish();
rollback;
