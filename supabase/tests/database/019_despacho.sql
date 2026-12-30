begin;
\ir ../helpers/comunes.psql
select plan(25);

-- El despacho corre al terminar la transacción; en la prueba se corre al terminar cada sentencia.
set constraints all immediate;

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('tecnico3@a.test') as tecnico3 \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre, lat, lng) values (:'emp_a', 'Palermo', -34.5800, -58.4200) returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Plomería') returning id as plomeria \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Electricidad') returning id as electricidad \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Gas') returning id as gas \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico3', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
-- Tomás: plomería, cubre Palermo. Tamara: plomería, cubre todo. Tito: electricidad, cubre todo.
select public.guardar_perfil_tecnico(:'emp_a', :'tecnico', array[:'plomeria']::uuid[], array[:'palermo']::uuid[]);
select public.guardar_perfil_tecnico(:'emp_a', :'tecnico2', array[:'plomeria']::uuid[], '{}');
select public.guardar_perfil_tecnico(:'emp_a', :'tecnico3', array[:'electricidad']::uuid[], '{}');

-- Sin configuración: manual. La OT queda para asignar y nadie recibe aviso.
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Pérdida en la cocina', null, 'media', :'plomeria', null, null, null, null) as ot1 \gset
select is((select estado::text from public.ordenes_trabajo where id = :'ot1'), 'nueva', 'Manual: la OT queda sin técnico');
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot1' and tipo like 'ot.%'), 0,
  'Manual y programada: ni técnicos ni gestión reciben aviso');

select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Se inunda el baño', null, 'urgente', :'plomeria', null, null, null, null, 'inmediata') as ot2 \gset
select is((select titulo from public.notificaciones where entidad_id = :'ot2' and tipo = 'ot.inmediata'),
  'Urgente para asignar: Se inunda el baño',
  'Manual e inmediata: quien gestiona recibe el aviso urgente, con qué es el trabajo (ADR 185)');
select is((select cuerpo from public.notificaciones where entidad_id = :'ot2' and tipo = 'ot.inmediata' limit 1),
  'Palermo. Todavía no tiene técnico. · OT-' || lpad((select numero::text from public.ordenes_trabajo where id = :'ot2'), 6, '0'),
  'El código va al final, abajo');

-- Asignar a mano: recién ahí le llega el aviso al técnico.
select public.asignar_tecnicos_ot(:'ot1', array[:'tecnico2']::uuid[], :'tecnico2', 1);
reset role;
select is((select tipo from public.notificaciones where entidad_id = :'ot1' and usuario_id = :'tecnico2'), 'ot.asignada',
  'Al asignar a mano, el técnico recibe el aviso');

-- Pasar a automático.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.config_despacho (empresa_id, modo) values (:'emp_a', 'automatico');
select is((select modo::text from public.config_despacho where empresa_id = :'emp_a'), 'automatico', 'El administrador configura el despacho');

select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Canilla rota', null, 'media', :'plomeria', null, null, null, null) as ot3 \gset
select is((select estado::text from public.ordenes_trabajo where id = :'ot3'), 'asignada', 'Automático: la OT queda asignada');
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot3' and principal), :'tecnico'::uuid,
  'Elige al de la especialidad que cubre ese local');
select is((select asignacion_automatica ->> 'cobertura' from public.ordenes_trabajo where id = :'ot3'), 'local',
  'La OT guarda por qué se eligió');
select is((select count(*)::int from public.ot_historial where ot_id = :'ot3' and estado_nuevo = 'asignada'), 1,
  'El historial registra la asignación');

select public.crear_orden_trabajo(:'emp_a', :'belgrano', 'Sin luz en la barra', null, 'alta', :'electricidad', null, null, null, null) as ot4 \gset
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot4'), :'tecnico3'::uuid,
  'Otra especialidad: va al técnico que la tiene');
select is((select count(*)::int from public.ot_tecnicos where ot_id = :'ot4' and usuario_id = :'tecnico'), 0,
  'Nunca va a alguien sin la especialidad');

select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Olor a gas', null, 'alta', :'gas', null, null, null, null) as ot5 \gset
select is((select estado::text from public.ordenes_trabajo where id = :'ot5'), 'nueva', 'Sin nadie de la especialidad: queda sin técnico');
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot5' and tipo = 'ot.sin_tecnico'), 1,
  'Y quien gestiona recibe "sin técnico disponible"');

-- De vacaciones: no se le asigna.
insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
  values (:'emp_a', :'tecnico', 'vacaciones', '2027-01-10 00:00-03', '2027-01-20 00:00-03');
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Revisar termotanque', null, 'baja', :'plomeria',
  '2027-01-12 10:00-03', null, null, null) as ot6 \gset
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot6'), :'tecnico2'::uuid,
  'Programada en las vacaciones del técnico: va a otro');

-- Inmediata: solo a quien está de turno o de guardia ahora.
insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin)
  values (:'emp_a', :'tecnico2', 'guardia_activa', now() - interval '1 hour', now() + interval '3 hours');
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Se rompió un caño', null, 'urgente', :'plomeria', null, null, null, null, 'inmediata') as ot7 \gset
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot7'), :'tecnico2'::uuid,
  'Inmediata: va al que está de guardia, aunque otro cubra el local');
reset role;
select is((select tipo from public.notificaciones where entidad_id = :'ot7' and usuario_id = :'tecnico2'), 'ot.asignada_urgente',
  'El técnico recibe el aviso como urgente');

-- Ticket en automático: pasa solo a OT con la misma atención y se asigna.
select pruebas.como(:'encargado');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, area_gestion_id, titulo, urgencia, atencion)
  values (:'emp_a', :'palermo', :'plomeria', 'Pierde el lavavajillas', 'alta', 'inmediata') returning id as tk \gset
reset role;
select is((select estado::text from public.tickets where id = :'tk'), 'convertido_en_ot', 'El ticket pasa solo a OT');
select is((select o.atencion::text || '/' || o.estado::text from public.ordenes_trabajo o join public.tickets t on t.ot_id = o.id where t.id = :'tk'),
  'inmediata/asignada', 'La OT del ticket es inmediata y ya tiene técnico');

-- Candidatos: los ve quien asigna, no el técnico.
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.candidatos_ot(:'ot1') where apto), 2, 'Candidatos aptos para plomería');
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select * from public.candidatos_ot(%L) $$, :'ot1'), '42501', null, 'El técnico no ve los candidatos');
select is((select count(*)::int from public.config_despacho), 0, 'El técnico no ve la configuración');
update public.config_despacho set modo = 'manual' where empresa_id = :'emp_a';
reset role;
select is((select modo::text from public.config_despacho where empresa_id = :'emp_a'), 'automatico', 'Ni la cambia');

-- Inmediata sin empezar: pasado el tiempo, se avisa una vez a quien gestiona.
set local session_replication_role = replica;
update public.ordenes_trabajo set creado_en = now() - interval '2 hours' where id = :'ot7';
set local session_replication_role = origin;
select is(privado.revisar_inmediatas() >= 1 and privado.revisar_inmediatas() = 0, true,
  'Inmediata sin empezar: avisa una sola vez');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.config_despacho), 0, 'Aislamiento: la empresa B no ve la configuración de A');
reset role;

select * from finish();
rollback;
