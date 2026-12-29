begin;
\ir ../helpers/comunes.psql
select plan(20);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('existente@x.test') as existente \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));

-- Lista con email y si ya entró.
select is((select count(*)::int from public.usuarios_empresa(:'emp_a')), 2, 'El administrador ve los usuarios de la empresa');
select is((select email from public.usuarios_empresa(:'emp_a') where usuario_id = :'coord'), 'coord@a.test', 'Con su email');

-- Invitar a alguien que ya tiene cuenta: se suma directo.
select is(public.invitar_usuario(:'emp_a', ' Existente@X.test ', 'Ernesto', pruebas.rol(:'emp_a', 'Técnico')) ->> 'resultado', 'agregado',
  'Si ya tiene cuenta, se suma a la empresa');
select is((select rol_nombre from public.usuarios_empresa(:'emp_a') where usuario_id = :'existente'), 'Técnico', 'Con el rol elegido');
select throws_ok(
  format($$ select public.invitar_usuario(%L, 'existente@x.test', '', %L) $$, :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  '23505', null, 'No se invita dos veces a la misma persona');

-- Invitar a alguien nuevo: queda pendiente con rol y locales.
select public.invitar_usuario(:'emp_a', 'nueva@a.test', 'Nora', pruebas.rol(:'emp_a', 'Encargado de local'), array[:'palermo']::uuid[]) ->> 'id' as inv \gset
select is((select estado::text from public.invitaciones where id = :'inv'), 'pendiente', 'Persona nueva: la invitación queda pendiente');
select throws_ok(
  format($$ select public.invitar_usuario(%L, 'no-es-mail', '', %L) $$, :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  '22023', null, 'El email tiene que ser válido');
select throws_ok(
  format($$ select public.invitar_usuario(%L, 'x@a.test', '', %L) $$, :'emp_a', pruebas.rol(:'emp_b', 'Técnico')),
  '22023', null, 'El rol tiene que ser de la empresa');
reset role;

-- El coordinador ve la lista pero no invita; el técnico no ve nada.
select pruebas.como(:'coord');
set local role authenticated;
select throws_ok(
  format($$ select public.invitar_usuario(%L, 'otra@a.test', '', %L) $$, :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  '42501', null, 'Sin permiso no se invita');
reset role;
select pruebas.como(:'existente');
set local role authenticated;
select throws_ok(format($$ select * from public.usuarios_empresa(%L) $$, :'emp_a'), '42501', null, 'Sin permiso no ve la lista');
select is((select count(*)::int from public.invitaciones), 0, 'Ni las invitaciones');
reset role;

-- Al crearse la cuenta se aplica la invitación (la crea Supabase Auth, sin sesión de usuario).
select set_config('request.jwt.claims', '', true);
select pruebas.crear_usuario('nueva@a.test') as nueva \gset
select is((select estado::text from public.invitaciones where id = :'inv'), 'aceptada', 'Al crear la cuenta, la invitación se acepta');
select is((select m.rol_id from public.membresias m where m.usuario_id = :'nueva' and m.empresa_id = :'emp_a'),
  pruebas.rol(:'emp_a', 'Encargado de local'), 'Queda con el rol invitado');
select is((select count(*)::int from public.membresia_locales ml join public.membresias m on m.id = ml.membresia_id
           where m.usuario_id = :'nueva' and ml.local_id = :'palermo'), 1, 'Y con sus locales');

-- Cambiar rol, locales y activo.
select pruebas.como(:'admin_a');
set local role authenticated;
select (select membresia_id from public.usuarios_empresa(:'emp_a') where usuario_id = :'existente') as m_ex \gset
select is(public.guardar_membresia(:'m_ex', pruebas.rol(:'emp_a', 'Técnico'), array[:'palermo']::uuid[], false, 1), 2,
  'Se cambian locales y se desactiva');
select is((select activo from public.usuarios_empresa(:'emp_a') where usuario_id = :'existente'), false, 'Queda inactivo');
select throws_ok(
  format($$ select public.guardar_membresia(%L, %L, '{}', false, 1) $$, :'m_ex', pruebas.rol(:'emp_a', 'Técnico')),
  '40001', null, 'Con la versión vieja no se pisa');
select (select membresia_id from public.usuarios_empresa(:'emp_a') where usuario_id = :'admin_a') as m_yo \gset
select throws_ok(
  format($$ select public.guardar_membresia(%L, %L, '{}', true, 1) $$, :'m_yo', pruebas.rol(:'emp_a', 'Técnico')),
  '42501', null, 'Nadie se cambia su propio rol');
-- Cancelar una invitación.
select public.invitar_usuario(:'emp_a', 'otra@a.test', '', pruebas.rol(:'emp_a', 'Técnico')) ->> 'id' as inv2 \gset
select public.cancelar_invitacion(:'inv2', 1);
select is((select estado::text from public.invitaciones where id = :'inv2'), 'cancelada', 'Se cancela una invitación');
reset role;

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.invitaciones), 0, 'Aislamiento: la empresa B no ve invitaciones de A');
reset role;

select * from finish();
rollback;
