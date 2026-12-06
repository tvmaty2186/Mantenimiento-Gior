begin;
\ir ../helpers/comunes.psql
select plan(16);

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
reset role;

-- El técnico registra su celular.
select pruebas.como(:'tecnico');
set local role authenticated;
select lives_ok(format($$ select public.registrar_dispositivo_push(%L, 'ExponentPushToken[abcdefghij123]', 'android') $$, :'emp_a'),
  'Registra su celular');
select lives_ok(format($$ select public.registrar_dispositivo_push(%L, 'ExponentPushToken[abcdefghij123]', 'android') $$, :'emp_a'),
  'Registrarlo de nuevo no duplica');
select is((select count(*)::int from public.dispositivos_push), 1, 'Ve su celular una sola vez');
select throws_ok(format($$ select public.registrar_dispositivo_push(%L, 'cualquier cosa', 'android') $$, :'emp_a'),
  '22023', 'El aviso del celular no es válido.', 'Rechaza un token que no es de Expo');
select throws_ok(format($$ select public.registrar_dispositivo_push(%L, 'ExponentPushToken[abcdefghij123]', 'android') $$, :'emp_b'),
  '42501', null, 'No registra en otra empresa');
select throws_ok($$ insert into public.dispositivos_push (empresa_id, usuario_id, token, plataforma)
                    values (gen_random_uuid(), auth.uid(), 'ExponentPushToken[abcdefghij999]', 'android') $$,
  '42501', null, 'No se escribe directo en la tabla');
reset role;

-- Aislamiento: otra persona de la misma empresa y el admin de otra no ven el celular.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.dispositivos_push), 0, 'Otra empresa no ve celulares');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.dispositivos_push), 0, 'Ni el admin ve el celular de otro');
reset role;

-- Una notificación nueva sale por push al celular del técnico.
select privado.notificar(:'emp_a', :'tecnico', 'ot.asignada', 'Te asignaron la OT-000001', 'Freidora', '/admin/ordenes/x');
select is((select push_estado from public.notificaciones where usuario_id = :'tecnico'), 'enviada', 'La notificación quedó enviada');
select is((select body -> 0 ->> 'to' from net.pedidos_prueba order by id desc limit 1), 'ExponentPushToken[abcdefghij123]',
  'El pedido va al celular registrado');
select is((select body -> 0 -> 'data' ->> 'enlace' from net.pedidos_prueba order by id desc limit 1), '/admin/ordenes/x',
  'Lleva el enlace para abrir la OT');

-- Sin celular registrado no se manda nada.
select privado.notificar(:'emp_a', :'tecnico2', 'ot.asignada', 'Te asignaron la OT-000002', null, null);
select is((select push_estado from public.notificaciones where usuario_id = :'tecnico2'), 'sin_dispositivo', 'Sin celular: sin_dispositivo');

-- Expo responde que el celular ya no existe: se desactiva.
insert into net._http_response (id, status_code, content)
select push_solicitud, 200, '{"data":[{"status":"error","details":{"error":"DeviceNotRegistered"}}]}'
  from public.notificaciones where usuario_id = :'tecnico';
select privado.procesar_push();
select is((select push_estado from public.notificaciones where usuario_id = :'tecnico'), 'error', 'La respuesta con error queda anotada');
select is((select activo from public.dispositivos_push where usuario_id = :'tecnico'), false, 'El celular que ya no existe se desactiva');

-- Si otra persona entra en el mismo celular, el anterior deja de recibir.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.registrar_dispositivo_push(:'emp_a', 'ExponentPushToken[abcdefghij123]', 'android');
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select public.registrar_dispositivo_push(:'emp_a', 'ExponentPushToken[abcdefghij123]', 'android');
select is((select count(*)::int from public.dispositivos_push where activo), 1, 'El celular pasa a quien entró ahora');
select public.quitar_dispositivo_push('ExponentPushToken[abcdefghij123]');
select is((select count(*)::int from public.dispositivos_push where activo), 0, 'Al salir, el celular deja de recibir');
reset role;

select * from finish();
rollback;
