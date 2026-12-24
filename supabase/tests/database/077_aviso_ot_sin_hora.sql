-- ADR 133: el aviso de OT asignada muestra solo el día si la OT es sin hora (00:00 de Argentina).
begin;
\ir ../helpers/comunes.psql
select plan(2);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 81, :'palermo', 'Sin hora', 'ticket', 'nueva', '2026-12-21 00:00-03') returning id as ot_sin \gset
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado, programada_para)
  values (:'emp_a', 82, :'palermo', 'Con hora', 'ticket', 'nueva', '2026-12-21 14:30-03') returning id as ot_con \gset
set local session_replication_role = origin;

insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot_sin', :'tec', true);
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot_con', :'tec', true);

select is((select cuerpo from public.notificaciones where entidad_id = :'ot_sin'), 'Palermo · 21/12 · OT-000081',
  'OT sin hora: el aviso dice solo el día');
select is((select cuerpo from public.notificaciones where entidad_id = :'ot_con'), 'Palermo · 21/12 a las 14:30 · OT-000082',
  'OT con hora: el aviso dice día y hora');

select * from finish();
rollback;
