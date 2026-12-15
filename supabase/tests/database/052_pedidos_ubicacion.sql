begin;
\ir ../helpers/comunes.psql
select plan(15);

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
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
-- Sin seguimiento prendido no se pide.
select throws_ok(format($$ select public.pedir_ubicacion(%L, %L) $$, :'emp_a', :'tecnico'),
  '22023', 'Fuera del horario de seguimiento no se pide la ubicación.', 'Fuera de horario no se pide');
insert into public.config_seguimiento (empresa_id, activo, dias, hora_desde, hora_hasta)
values (:'emp_a', true, '{1,2,3,4,5,6,7}', '00:00', '00:00');
reset role;

-- El técnico tiene la app en un celular.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.registrar_dispositivo_push(:'emp_a', 'ExponentPushToken[abcdefghijklmnop]', 'android');
-- Un técnico no le pide la ubicación a otro.
select throws_ok(format($$ select public.pedir_ubicacion(%L, %L) $$, :'emp_a', :'tecnico2'),
  '42501', 'No podés pedir ubicaciones.', 'Un técnico no pide ubicaciones');
-- Sin pedidos, responder no guarda nada.
select is(public.responder_pedidos_ubicacion(:'emp_a', -34.6, -58.4, 10), 0, 'Sin pedidos no responde');
select is((select count(*)::int from public.ubicaciones_tecnico where usuario_id = :'tecnico'), 0, 'Ni guarda la posición');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.pedir_ubicacion(:'emp_a', :'tecnico') as p1 \gset
select is((:'p1'::jsonb) ->> 'push_estado', 'enviado', 'Con celular, el pedido sale');
select is((public.pedir_ubicacion(:'emp_a', :'tecnico') ->> 'repetido')::boolean, true, 'Dos pedidos seguidos no mandan dos avisos');
select is(public.pedir_ubicacion(:'emp_a', :'tecnico2') ->> 'push_estado', 'sin_celular', 'Sin celular queda anotado');
select throws_ok(format($$ select public.pedir_ubicacion(%L, %L) $$, :'emp_a', :'admin_b'),
  '22023', 'Esa persona no está activa en la empresa.', 'Solo a personas de la empresa');
select throws_ok($$ update public.pedidos_ubicacion set lat = 1 $$, '42501', null, 'El panel no escribe la respuesta');
reset role;

-- El celular responde: el pedido queda contestado y la posición se ve en el mapa como consulta.
select pruebas.como(:'tecnico');
set local role authenticated;
select is(public.responder_pedidos_ubicacion(:'emp_a', -34.588900, -58.430500, 12), 1, 'Responde el pedido');
select is((select origen::text from public.ubicaciones_tecnico where usuario_id = :'tecnico'), 'consulta', 'La posición queda como consulta');
select is((select count(*)::int from public.pedidos_ubicacion), 1, 'El técnico ve solo sus pedidos');
reset role;
select throws_ok(format($$ update public.pedidos_ubicacion set lat = 0 where id = %L $$, (:'p1'::jsonb) ->> 'id'),
  '42501', 'El pedido de ubicación no se puede cambiar.', 'La respuesta no se cambia');

select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.pedidos_ubicacion where respondido_en is not null), 1, 'El administrador ve la respuesta');
reset role;

-- Aislamiento: otra empresa no ve los pedidos.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.pedidos_ubicacion), 0, 'Otra empresa no ve los pedidos');
reset role;

select * from finish();
rollback;
