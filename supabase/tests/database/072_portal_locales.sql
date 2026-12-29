begin;
\ir ../helpers/comunes.psql
select plan(17);

-- ADR 128: técnicos del local (con cómo están hoy) y próximas visitas, para quien ve el local.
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
update public.usuarios set nombre = 'Luis', apellido = 'Gómez' where id = :'tec2';
update public.usuarios set nombre = 'Marta', apellido = 'Sosa' where id = :'tec3';

-- Hoy: tec1 llegó a Palermo; tec2 tiene la ficha Mañana; tec3 está de licencia (Enfermedad).
select id as manana from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'M' \gset
select id as enfermedad from public.fichas_turno where empresa_id = :'emp_a' and nombre = 'Enfermedad' \gset
select pruebas.como(:'admin_a');
set local role authenticated;
select public.asignar_ficha_turno(:'emp_a', :'tec2', privado.hoy_ar(), :'manana');
select public.asignar_ficha_turno(:'emp_a', :'tec3', privado.hoy_ar(), :'enfermedad');
reset role;
set local session_replication_role = replica;
insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, registrada_en)
  values (:'emp_a', :'palermo', :'tec1', 'llegada', -34.58, -58.42, now());
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, tipo, estado, programada_para)
  values (:'emp_a', 1, :'palermo', 'Preventivo cámara', 'preventiva', 'asignada', now() + interval '3 days') returning id as ot1 \gset
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado, programada_para)
  values (:'emp_a', 2, :'palermo', 'Muy lejos', 'asignada', now() + interval '60 days');
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado, programada_para)
  values (:'emp_a', 3, :'palermo', 'Cancelada', 'cancelada', now() + interval '2 days');
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado, programada_para)
  values (:'emp_a', 4, :'belgrano', 'De Belgrano', 'asignada', now() + interval '2 days');
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot1', :'tec2', true);
set local session_replication_role = origin;

select pruebas.como(:'enc');
set local role authenticated;
select is((select count(*)::int from public.tecnicos_del_local(:'palermo')), 4, 'El encargado ve al referente y a los 3 técnicos');
select is((select nombre from public.tecnicos_del_local(:'palermo') where referente), 'Ana Ruiz', 'El referente es el Supervisor regional');
select is((select telefono from public.tecnicos_del_local(:'palermo') where referente), '1111', 'Del referente se ve el teléfono');
select is((select telefono from public.tecnicos_del_local(:'palermo') where usuario_id = :'tec1'), null, 'De los técnicos, no');
select is((select estado from public.tecnicos_del_local(:'palermo') where usuario_id = :'tec1'), 'en_este_local', 'Quien llegó está en el local');
select is((select desde is not null from public.tecnicos_del_local(:'palermo') where usuario_id = :'tec1'), true, 'Con la hora de llegada');
select results_eq(format($$ select estado, turno from public.tecnicos_del_local(%L) where usuario_id = %L $$, :'palermo', :'tec2'),
  $$ values ('de_turno', 'Mañana') $$, 'Con turno hoy: de turno, con el nombre de la ficha');
select results_eq(format($$ select estado, turno from public.tecnicos_del_local(%L) where usuario_id = %L $$, :'palermo', :'tec3'),
  $$ values ('no_disponible', null::text) $$, 'De licencia: no disponible, sin decir el motivo');
select is((select count(*)::int from public.tecnicos_del_local(:'belgrano')), 0, 'No ve los de un local que no es suyo');
select results_eq(format($$ select ot_numero, tecnicos from public.proximas_visitas_local(%L) $$, :'palermo'),
  $$ values (1::bigint, array['Luis Gómez']) $$, 'Próximas visitas: solo las del mes, sin canceladas');
select is((select count(*)::int from public.proximas_visitas_local(:'belgrano')), 0, 'No ve visitas de otro local');
reset role;

select pruebas.como(:'sup');
set local role authenticated;
select is((select count(*)::int from public.proximas_visitas_local(:'belgrano')), 1, 'El supervisor ve las de todos sus locales');
reset role;

select pruebas.como(:'enc2');
set local role authenticated;
select is((select count(*)::int from public.tecnicos_del_local(:'belgrano')), 1, 'En Belgrano, solo el referente (sin técnicos asignados)');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tecnicos_del_local(:'palermo')), 0, 'Otra empresa no ve nada');
select is((select count(*)::int from public.proximas_visitas_local(:'palermo')), 0, 'Ni sus visitas');
reset role;

select set_config('request.jwt.claims', '', true);
set local role authenticated;
select is((select count(*)::int from public.tecnicos_del_local(:'palermo')), 0, 'Sin sesión, nada');
reset role;
set local role anon;
select throws_ok(format($$ select * from public.tecnicos_del_local(%L) $$, :'palermo'), '42501', null, 'Anónimo no la puede llamar');
reset role;

select * from finish();
rollback;
