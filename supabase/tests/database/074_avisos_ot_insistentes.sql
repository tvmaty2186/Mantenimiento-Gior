-- ADR 130: el aviso de OT asignada no se puede apagar, sale con alarma, insiste y avisa a quien asigna.
begin;
\ir ../helpers/comunes.psql
select plan(17);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
update public.usuarios set nombre = 'Juan', apellido = 'Pérez' where id = :'tec';

set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado)
  values (:'emp_a', 77, :'palermo', 'Cámara sin frío', 'ticket', 'asignada') returning id as ot \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec', true);
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec2', false);
set local session_replication_role = origin;

-- El técnico había apagado "Me asignan una OT": igual le llega.
select pruebas.como(:'tec');
set local role authenticated;
select public.registrar_dispositivo_push(:'emp_a', 'ExponentPushToken[tecnico0000001]', 'android');
insert into public.preferencias_avisos (empresa_id, usuario_id, tipo, activo) values (:'emp_a', :'tec', 'ot.asignada', false);
insert into public.preferencias_avisos (empresa_id, usuario_id, tipo, activo) values (:'emp_a', :'tec', 'ot.devuelta', false);
reset role;

select privado.notificar(:'emp_a', :'tec', 'ot.asignada', 'Te asignaron la OT-000077', 'Cámara sin frío · Palermo',
  '/admin/ordenes/' || :'ot', 'ordenes_trabajo', :'ot');
select privado.notificar(:'emp_a', :'tec', 'ot.devuelta', 'Te devolvieron la OT-000077', null, null);
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec' and tipo = 'ot.asignada'), 1,
  'El aviso de OT asignada llega aunque lo haya apagado');
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec' and tipo = 'ot.devuelta'), 0,
  'Los avisos que no son críticos siguen respetando la preferencia');

-- Sale con alarma y prioridad alta.
select is((select body -> 0 ->> 'channelId' from net.pedidos_prueba order by id desc limit 1), 'ot-asignada',
  'Usa el canal de alarma de la app');
select is((select body -> 0 ->> 'priority' from net.pedidos_prueba order by id desc limit 1), 'high', 'Con prioridad alta');
select is((select (body -> 0 -> 'data' ->> 'critico')::boolean from net.pedidos_prueba order by id desc limit 1), true,
  'La app sabe que es crítico');

-- Una urgencia también va con prioridad alta (antes salía con prioridad normal).
select privado.notificar(:'emp_a', :'tec', 'ot.asignada_urgente', 'Urgente: OT-000077 en Palermo', null, null);
select is((select body -> 0 ->> 'priority' from net.pedidos_prueba order by id desc limit 1), 'high', 'La urgencia sale con prioridad alta');
delete from public.notificaciones where tipo = 'ot.asignada_urgente';

-- Recién llegado: no insiste todavía ni avisa a nadie.
select privado.procesar_push();
select is((select insistencias::int from public.notificaciones where usuario_id = :'tec' and tipo = 'ot.asignada'), 0,
  'Recién mandado no insiste');

-- Pasaron 2 minutos sin confirmar: vuelve a sonar.
set local session_replication_role = replica;
update public.notificaciones set creado_en = now() - interval '2 minutes' where usuario_id = :'tec' and tipo = 'ot.asignada';
set local session_replication_role = origin;
select count(*) as antes from net.pedidos_prueba \gset
select privado.procesar_push();
select is((select count(*)::int from net.pedidos_prueba), :'antes'::int + 1, 'A los 2 minutos lo vuelve a mandar');
select is((select body -> 0 ->> 'title' from net.pedidos_prueba order by id desc limit 1), 'Sin confirmar: Te asignaron la OT-000077',
  'Con el título "Sin confirmar"');
select privado.procesar_push();
select is((select count(*)::int from net.pedidos_prueba), :'antes'::int + 1, 'No insiste de nuevo antes de los 2 minutos');
select is((select count(*)::int from public.notificaciones where tipo = 'ot.sin_confirmar'), 0, 'A los 2 minutos todavía no avisa a nadie');

-- Pasaron 5 minutos: avisa a quien asigna técnicos, una sola vez.
set local session_replication_role = replica;
update public.notificaciones set creado_en = now() - interval '5 minutes', ultima_insistencia = now() - interval '3 minutes'
 where usuario_id = :'tec' and tipo = 'ot.asignada';
set local session_replication_role = origin;
select privado.procesar_push();
select is((select titulo from public.notificaciones where tipo = 'ot.sin_confirmar' and usuario_id = :'admin_a'),
  'Juan Pérez no confirmó: Cámara sin frío', 'Al administrador le llega que el técnico no confirmó');
select privado.procesar_push();
select is((select count(*)::int from public.notificaciones where tipo = 'ot.sin_confirmar' and usuario_id = :'admin_a'), 1,
  'Ese aviso llega una sola vez');
select is((select count(*)::int from public.notificaciones where tipo = 'ot.sin_confirmar' and usuario_id = :'admin_b'), 0,
  'No le llega a otra empresa');

-- Sin celular registrado: avisa enseguida a quien asigna.
select privado.notificar(:'emp_a', :'tec2', 'ot.asignada', 'Te asignaron la OT-000077', null,
  '/admin/ordenes/' || :'ot', 'ordenes_trabajo', :'ot');
select privado.procesar_push();
select is((select count(*)::int from public.notificaciones where tipo = 'ot.sin_confirmar' and cuerpo like 'No tiene la app%'), 1,
  'Si el técnico no tiene la app con avisos, avisa en el momento');

-- Confirmó la lectura: deja de insistir.
select pruebas.como(:'tec');
set local role authenticated;
select public.confirmar_lectura_notificacion(id, 'app') from public.notificaciones where tipo = 'ot.asignada';
reset role;
set local session_replication_role = replica;
update public.notificaciones set ultima_insistencia = now() - interval '5 minutes' where usuario_id = :'tec' and tipo = 'ot.asignada';
set local session_replication_role = origin;
select count(*) as antes from net.pedidos_prueba \gset
select privado.procesar_push();
select is((select count(*)::int from net.pedidos_prueba), :'antes'::int, 'Después de confirmar no vuelve a sonar');

-- Si la OT ya empezó, tampoco insiste con el otro técnico.
set local session_replication_role = replica;
update public.notificaciones set ultima_insistencia = now() - interval '5 minutes', creado_en = now() - interval '5 minutes'
 where usuario_id = :'tec2' and tipo = 'ot.asignada';
set local session_replication_role = origin;
set local session_replication_role = replica;
update public.ordenes_trabajo set estado = 'en_curso' where id = :'ot';
set local session_replication_role = origin;
select privado.procesar_push();
select is((select count(*)::int from net.pedidos_prueba), :'antes'::int, 'Con la OT empezada no insiste más');

select * from finish();
rollback;
