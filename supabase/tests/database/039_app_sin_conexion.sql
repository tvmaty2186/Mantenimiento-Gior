begin;
\ir ../helpers/comunes.psql
select plan(13);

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
-- La OT se "creó" hace dos horas, para que las horas del celular sean posteriores.
set local session_replication_role = replica;
update public.ordenes_trabajo set creado_en = now() - interval '2 hours' where id = :'ot';
set local session_replication_role = origin;

select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico_b', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));
reset role;

select gen_random_uuid() as op1 \gset
select gen_random_uuid() as op2 \gset
select gen_random_uuid() as op3 \gset
select (now() - interval '40 minutes') as hora1 \gset
select (now() - interval '5 minutes') as hora2 \gset

select pruebas.como(:'tecnico');
set local role authenticated;
-- Inició sin señal hace 40 minutos; llega ahora.
select is(public.sincronizar_estado_ot(:'op1', :'ot', 'en_curso', null, -34.588720, -58.430500, 8, false, :'hora1') ->> 'estado',
  'aplicada', 'La acción guardada se aplica');
select is(public.sincronizar_estado_ot(:'op1', :'ot', 'en_curso', null, -34.588720, -58.430500, 8, false, :'hora1') ->> 'estado',
  'aplicada', 'Si se manda dos veces devuelve lo mismo');
select is((select count(*)::int from public.ot_historial where ot_id = :'ot' and estado_nuevo = 'en_curso'), 1,
  'Y no se aplica dos veces');
select results_eq(
  format($$ select sin_conexion, hora_dispositivo, distancia_local_m from public.ot_historial where ot_id = %L and estado_nuevo = 'en_curso' $$, :'ot'),
  format($$ values (true, %L::timestamptz, 20) $$, :'hora1'),
  'El historial anota que fue sin señal, la hora del celular y la distancia');
select is((select iniciada_en from public.ordenes_trabajo where id = :'ot'), :'hora1'::timestamptz, 'La OT empezó a la hora del celular');
select is((select count(*)::int from public.ubicaciones_tecnico where usuario_id = :'tecnico' and origen = 'accion' and sin_conexion), 1,
  'La posición queda como tomada sin conexión');

-- Finalizó sin señal hace 5 minutos (la versión de la OT no hace falta).
select is(public.sincronizar_estado_ot(:'op2', :'ot', 'finalizada', null, -34.588720, -58.430500, 8, false, :'hora2') ->> 'estado',
  'aplicada', 'Finaliza desde la cola');
select is((select finalizada_en from public.ordenes_trabajo where id = :'ot'), :'hora2'::timestamptz, 'Con la hora del celular');

-- Lo que ya no se puede hacer queda rechazado con el motivo, sin cortar la cola.
select is(public.sincronizar_estado_ot(:'op3', :'ot', 'pausada', 'Falta repuesto', -34.5887, -58.4305, 8, false, now()) ->> 'estado',
  'rechazada', 'Pausar una OT finalizada se rechaza');
select is((select estado::text from public.operaciones where operacion_id = :'op3'), 'rechazada', 'Y queda anotado');
select is(public.sincronizar_estado_ot(gen_random_uuid(), :'ot', 'en_curso', null, -34.5887, -58.4305, 8, false,
  now() - interval '10 days') ->> 'mensaje',
  'La hora del celular no es válida. Revisá la fecha y la hora del teléfono.', 'Una hora imposible se rechaza');
reset role;

-- Aislamiento: el técnico de otra empresa no aplica nada ni reusa una acción ajena.
select pruebas.como(:'tecnico_b');
set local role authenticated;
select is(public.sincronizar_estado_ot(gen_random_uuid(), :'ot', 'en_curso', null, -34.5887, -58.4305, 8, false, now()) ->> 'estado',
  'rechazada', 'Otra empresa no cambia la OT');
select throws_ok(
  format($$ select public.sincronizar_estado_ot(%L, %L, 'en_curso', null, -34.5887, -58.4305, 8, false, now()) $$, :'op1', :'ot'),
  '42501', 'Esa acción no es tuya.', 'No puede reusar la acción de otro');
reset role;

select * from finish();
rollback;
