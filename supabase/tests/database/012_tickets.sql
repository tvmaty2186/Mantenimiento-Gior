begin;
\ir ../helpers/comunes.psql
select plan(24);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('encargado2@a.test') as encargado2 \gset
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
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Canilla') returning id as canilla \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'belgrano', 'Horno') returning id as horno_bel \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Plomería') returning id as plomeria \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado2', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo'), (:'m_enc2', :'belgrano');
reset role;

-- El encargado crea un ticket en su local eligiendo la especialidad.
select pruebas.como(:'encargado');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, equipo_id, area_gestion_id, titulo, urgencia)
  values (:'emp_a', :'palermo', :'canilla', :'plomeria', 'Pierde la canilla de la bacha', 'alta')
  returning id as tk1, numero as tk1_numero, estado as tk1_estado \gset
select is(:'tk1_estado'::text, 'abierto', 'El ticket nace abierto');
select is(:'tk1_numero'::text, '1', 'Tiene número correlativo por empresa');
select throws_ok(
  format($$ insert into public.tickets (empresa_id, local_id, titulo) values (%L, %L, 'Otro local') $$, :'emp_a', :'belgrano'),
  '42501', null, 'No crea tickets en locales que no tiene asignados');
select throws_ok(
  format($$ insert into public.tickets (empresa_id, local_id, equipo_id, titulo) values (%L, %L, %L, 'Equipo de otro local') $$,
         :'emp_a', :'palermo', :'horno_bel'),
  '23514', 'El equipo no es de ese local.', 'El equipo tiene que ser del local del ticket');
select throws_ok(
  format($$ update public.tickets set estado = 'cerrado' where id = %L $$, :'tk1'),
  '42501', null, 'El encargado no cambia el estado con un UPDATE');
select lives_ok(
  format($$ insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'Es urgente, se inunda') $$, :'emp_a', :'tk1'),
  'El encargado escribe en el hilo');
select is((select autor_id from public.ticket_mensajes where ticket_id = :'tk1'), :'encargado'::uuid, 'El autor lo pone el sistema');
select throws_ok(
  format($$ select public.cambiar_estado_ticket(%L, 'en_revision', null, 1) $$, :'tk1'),
  '42501', null, 'El encargado no pasa el ticket a revisión');
reset role;

select pruebas.como(:'encargado2');
set local role authenticated;
select is((select count(*)::int from public.tickets), 0, 'Otro encargado no ve tickets de un local ajeno');
select is((select count(*)::int from public.ticket_mensajes), 0, 'Ni sus mensajes');
select throws_ok(
  format($$ insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'hola') $$, :'emp_a', :'tk1'),
  '42501', null, 'Ni puede escribir en el hilo');
reset role;

-- Administración revisa y convierte en OT.
select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.cambiar_estado_ticket(:'tk1', 'en_revision', null, 1), 2, 'Administración pasa el ticket a revisión');
select public.convertir_ticket_en_ot(:'tk1', 2) as ot1 \gset
select results_eq(
  format($$ select estado::text, ot_id from public.tickets where id = %L $$, :'tk1'),
  format($$ values ('convertido_en_ot', %L::uuid) $$, :'ot1'),
  'El ticket queda con su OT');
select results_eq(
  format($$ select origen::text, ticket_id, area_gestion_id, prioridad::text from public.ordenes_trabajo where id = %L $$, :'ot1'),
  format($$ values ('ticket', %L::uuid, %L::uuid, 'alta') $$, :'tk1', :'plomeria'),
  'La OT sale del ticket con su especialidad y urgencia');
select is((select count(*)::int from public.ot_equipos where ot_id = :'ot1' and equipo_id = :'canilla'), 1, 'La OT lleva el equipo del ticket');
select throws_ok(
  format($$ select public.convertir_ticket_en_ot(%L, 3) $$, :'tk1'),
  '22023', null, 'No se convierte dos veces');

-- La OT avanza hasta validada: el ticket queda resuelto.
select public.asignar_tecnicos_ot(:'ot1', array[:'tecnico']::uuid[], :'tecnico', 2) as v \gset
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.cambiar_estado_ot(:'ot1', 'en_curso', null, :v) as v \gset
select public.cambiar_estado_ot(:'ot1', 'finalizada', null, :v) as v \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'ot1', 'validada', null, :v) as v \gset
select is((select estado::text from public.tickets where id = :'tk1'), 'resuelto', 'Al validar la OT el ticket queda resuelto');
select ok((select count(*) from public.ticket_mensajes where ticket_id = :'tk1' and autor_tipo = 'sistema') >= 3,
  'Los cambios de estado quedan en el hilo');
reset role;

-- El encargado reabre (con motivo) o cierra.
select pruebas.como(:'encargado');
set local role authenticated;
select throws_ok(
  format($$ select public.cambiar_estado_ticket(%L, 'en_revision', '', %s) $$, :'tk1', (select version from public.tickets where id = :'tk1')),
  '22023', 'Contá por qué sigue el problema.', 'Para reabrir hay que contar el motivo');
select lives_ok(
  format($$ select public.cambiar_estado_ticket(%L, 'cerrado', null, %s) $$, :'tk1', (select version from public.tickets where id = :'tk1')),
  'El encargado cierra el ticket resuelto');
select throws_ok(
  format($$ update public.ticket_mensajes set texto = 'x' where ticket_id = %L $$, :'tk1'),
  '42501', null, 'El hilo no se modifica');
reset role;

-- Rechazo con motivo.
select pruebas.como(:'encargado2');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'belgrano', 'Repetido') returning id as tk2 \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(
  format($$ select public.cambiar_estado_ticket(%L, 'rechazado', null, 1) $$, :'tk2'),
  '22023', 'Contá el motivo del rechazo.', 'Rechazar pide motivo');
select is(public.cambiar_estado_ticket(:'tk2', 'rechazado', 'Ya está resuelto', 1), 2, 'Se rechaza con motivo');
reset role;

-- Aislamiento entre empresas.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tickets) + (select count(*)::int from public.ticket_mensajes), 0,
  'La empresa B no ve tickets ni mensajes de la A');
reset role;

select * from finish();
rollback;
