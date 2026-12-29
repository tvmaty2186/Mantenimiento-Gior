begin;
\ir ../helpers/comunes.psql
select plan(21);

-- ADR 139: eliminar a una persona de la empresa y cambiarle el mail, con los límites de ADR 116.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('coord2@a.test') as coord2 \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset
select pruebas.crear_usuario('doble@a.test') as doble \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
-- Como en Gior: el Coordinador gestiona usuarios (de roles menores).
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select pruebas.rol(:'emp_a', 'Jefe de área'), c, 'empresa'
from unnest(array['usuarios.invitar', 'usuarios.editar', 'usuarios.desactivar', 'tickets.crear',
  'tickets.firmar_conformidad', 'solicitudes.crear', 'herramientas.ver', 'ordenes.ejecutar', 'recorridas.iniciar',
  'equipos.crear']) c
on conflict do nothing;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'coord2', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'doble', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'doble', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'))
  returning id as m_tec \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_tec', :'palermo');
insert into public.tecnico_locales (empresa_id, usuario_id, local_id) values (:'emp_a', :'tec', :'palermo');
update public.usuarios set nombre_usuario = 'tecnico.uno' where id = :'tec';

-- Una OT abierta del técnico 2 (armada a mano, sin los disparadores que fijan estado y número).
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, origen, estado)
  values (:'emp_a', 901, :'palermo', 'Freidora', 'manual', 'asignada') returning id as ot \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot', :'tec2', true);
set local session_replication_role = origin;

-- Cambiar mail.
select pruebas.como(:'coord');
set local role authenticated;
select is(public.mail_para_cambiar(:'emp_a', :'tec', ' Nuevo@A.test '), 'nuevo@a.test',
  'El coordinador cambia el mail de un técnico (sin espacios y en minúscula)');
select is(public.mail_para_cambiar(:'emp_a', :'tec', ''), 'tecnico.uno@sin-mail.invalid',
  'Sin mail: queda el interno con su usuario');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'tec2@a.test') $$, :'emp_a', :'tec'),
  '22023', 'Ya hay otra cuenta con ese mail.', 'No se repite el mail de otra cuenta');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'sin arroba') $$, :'emp_a', :'tec'),
  '22023', 'Escribí un email válido.', 'Tiene que ser un mail');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'x@a.test') $$, :'emp_a', :'coord2'),
  '42501', null, 'A alguien de su mismo nivel no');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'x@a.test') $$, :'emp_a', :'admin_a'),
  '42501', null, 'Ni a alguien de un nivel mayor');
select is(public.mail_para_cambiar(:'emp_a', :'coord', 'yo@a.test'), 'yo@a.test',
  'Su propio mail lo cambia cada uno (migración 20261219002000)');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'x@a.test') $$, :'emp_a', :'doble'),
  '42501', null, 'Si también está en otra empresa, lo cambia un superadministrador');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'x@a.test') $$, :'emp_b', :'admin_b'),
  '42501', null, 'En otra empresa no');
reset role;

-- Eliminar.
select pruebas.como(:'tec2');
set local role authenticated;
select is(public.mail_para_cambiar(:'emp_a', :'tec2', 'Mio@a.test'), 'mio@a.test', 'El técnico cambia su propio mail');
select throws_ok(format($$ select public.mail_para_cambiar(%L, %L, 'x@a.test') $$, :'emp_a', :'tec'),
  '42501', null, 'Pero no el de otro');
select throws_ok(format($$ select public.eliminar_usuario(%L, %L) $$, :'emp_a', :'tec'),
  '42501', null, 'Un técnico no elimina a nadie');
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select throws_ok(format($$ select public.eliminar_usuario(%L, %L) $$, :'emp_a', :'tec2'),
  '22023', 'Tiene 1 OT abiertas: reasignalas antes de eliminarlo.', 'Con OT abiertas no se puede');
select throws_ok(format($$ select public.eliminar_usuario(%L, %L) $$, :'emp_a', :'coord2'),
  '42501', null, 'A alguien de su mismo nivel no');
select is(public.eliminar_usuario(:'emp_a', :'tec'), '{"cerrar_cuenta": true}'::jsonb,
  'Elimina al técnico y avisa que hay que cerrar la cuenta');
select is(public.eliminar_usuario(:'emp_a', :'doble'), '{"cerrar_cuenta": false}'::jsonb,
  'Si sigue en otra empresa, la cuenta queda abierta');
reset role;

select is((select count(*)::int from public.membresias where usuario_id = :'tec'), 0, 'Ya no es de la empresa');
select is((select count(*)::int from public.tecnico_locales where usuario_id = :'tec'), 0, 'Ni tiene sus locales');
select is((select nombre_usuario from public.usuarios where id = :'tec'), 'eliminado-' || left(replace(:'tec', '-', ''), 12),
  'Su nombre de usuario queda libre');
select is((select count(*)::int from public.membresias where usuario_id = :'doble' and empresa_id = :'emp_b'), 1,
  'En la otra empresa sigue igual');

-- El último administrador no se elimina (lo cuida la base).
select pruebas.como(:'super');
set local role authenticated;
set constraints all immediate;
select throws_ok(format($$ select public.eliminar_usuario(%L, %L) $$, :'emp_b', :'admin_b'),
  '23514', null, 'La empresa no queda sin administrador');
reset role;

select * from finish();
rollback;
