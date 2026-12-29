begin;
\ir ../helpers/comunes.psql
select plan(14);

-- ADR 157: el local le escribe por WhatsApp al técnico mientras está en turno y al supervisor regional siempre.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('enc2@a.test') as enc2 \gset
select pruebas.crear_usuario('sup@a.test') as sup \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset
select pruebas.crear_usuario('tec3@a.test') as tec3 \gset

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
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional'))
  returning id as m_sup \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tec1', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tec3', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresia_locales (membresia_id, local_id) values
  (:'m_enc', :'palermo'), (:'m_enc2', :'belgrano'), (:'m_sup', :'palermo'), (:'m_sup', :'belgrano');
insert into public.tecnico_locales (empresa_id, usuario_id, local_id) values
  (:'emp_a', :'tec1', :'palermo'), (:'emp_a', :'tec2', :'palermo'), (:'emp_a', :'tec3', :'palermo');
update public.usuarios set nombre = 'Ana', apellido = 'Ruiz', telefono = '1111' where id = :'sup';
update public.usuarios set nombre = 'Juan', apellido = 'Pérez', telefono = '2222' where id = :'tec1';
update public.usuarios set nombre = 'Luis', apellido = 'Gómez', telefono = '3333' where id = :'tec2';
update public.usuarios set nombre = 'Marta', apellido = 'Sosa', telefono = ' ' where id = :'tec3';


-- tec1 está en turno; tec2 terminó hace una hora y tiene franco; tec3, en turno pero sin teléfono.
set local session_replication_role = replica;
insert into public.turnos_publicados (empresa_id, usuario_id, fecha, inicio, fin, tipo, nombre) values
  (:'emp_a', :'tec1', privado.hoy_ar(), now() - interval '1 hour', now() + interval '1 hour', 'trabajo', 'Mañana'),
  (:'emp_a', :'tec2', privado.hoy_ar(), now() - interval '9 hours', now() - interval '1 hour', 'trabajo', 'Noche'),
  (:'emp_a', :'tec2', privado.hoy_ar(), now() - interval '1 hour', now() + interval '9 hours', 'franco', 'Franco'),
  (:'emp_a', :'tec3', privado.hoy_ar(), now() - interval '1 hour', now() + interval '1 hour', 'guardia_pasiva', 'Guardia');
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado) values (:'emp_a', 1, :'palermo', 'Horno', 'asignada') returning id as ot \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values
  (:'emp_a', :'ot', :'tec1', true), (:'emp_a', :'ot', :'tec2', false), (:'emp_a', :'ot', :'tec3', false);
insert into public.tickets (empresa_id, numero, local_id, titulo, ot_id, estado) values (:'emp_a', 1, :'palermo', 'Horno', :'ot', 'convertido_en_ot') returning id as con_ot \gset
insert into public.tickets (empresa_id, numero, local_id, titulo) values (:'emp_a', 2, :'palermo', 'Baldosa') returning id as sin_ot \gset
set local session_replication_role = origin;

select pruebas.como(:'enc');
set local role authenticated;
select is((select telefono from public.tecnicos_del_local(:'palermo') where usuario_id = :'tec1'), '2222', 'Del técnico en turno se ve el teléfono');
select is((select telefono from public.tecnicos_del_local(:'palermo') where usuario_id = :'tec2'), null, 'Del que está de franco, no');
select is((select telefono from public.tecnicos_del_local(:'palermo') where referente), '1111', 'Del supervisor regional, siempre');
select results_eq(format($$ select nombre, telefono, referente from public.contactos_del_pedido(%L) $$, :'con_ot'),
  $$ values ('Juan Pérez', '2222', false), ('Ana Ruiz', '1111', true) $$, 'Por el pedido: el técnico asignado en turno y el supervisor');
select results_eq(format($$ select nombre from public.contactos_del_pedido(%L) $$, :'sin_ot'), $$ values ('Ana Ruiz') $$, 'Sin técnico asignado, el supervisor');
reset role;

select pruebas.como(:'enc2');
set local role authenticated;
select is_empty(format($$ select * from public.contactos_del_pedido(%L) $$, :'con_ot'), 'El encargado de otro local no ve los contactos');
select is_empty(format($$ select * from public.tecnicos_del_local(%L) $$, :'palermo'), 'Ni los técnicos');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is_empty(format($$ select * from public.contactos_del_pedido(%L) $$, :'con_ot'), 'Otra empresa tampoco');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select results_eq(format($$ select nombre from public.contactos_del_pedido(%L) $$, :'con_ot'), $$ values ('Juan Pérez') $$, 'El supervisor no se ve a sí mismo');
reset role;

set local session_replication_role = replica;
update public.ordenes_trabajo set finalizada_en = now(), estado = 'finalizada' where id = :'ot';
set local session_replication_role = origin;
select pruebas.como(:'enc');
set local role authenticated;
select results_eq(format($$ select nombre from public.contactos_del_pedido(%L) $$, :'con_ot'), $$ values ('Ana Ruiz') $$, 'Terminado el trabajo, solo el supervisor');
select throws_ok(format($$ select privado.en_turno_ahora(%L, %L) $$, :'emp_a', :'tec1'), '42501', null, 'La función interna no se llama desde afuera');
reset role;

set local session_replication_role = replica;
update public.membresias set activo = false where id = :'m_sup';
set local session_replication_role = origin;
select pruebas.como(:'enc');
set local role authenticated;
select is_empty(format($$ select * from public.contactos_del_pedido(%L) $$, :'sin_ot'), 'Un supervisor desactivado no aparece');
reset role;
set local role anon;
select throws_ok(format($$ select * from public.contactos_del_pedido(%L) $$, :'con_ot'), '42501', null, 'Sin ingresar no se puede');
select throws_ok(format($$ select * from public.tecnicos_del_local(%L) $$, :'palermo'), '42501', null, 'Tampoco los técnicos');
reset role;

select * from finish();
rollback;
