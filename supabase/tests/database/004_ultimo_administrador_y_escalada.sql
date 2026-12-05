begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin@a.test') as admin \gset
select pruebas.crear_usuario('rrhh@a.test') as rrhh \gset
select pruebas.crear_usuario('nuevo@a.test') as nuevo \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin') as emp \gset
reset role;

select pruebas.como(:'admin');
set local role authenticated;
select pruebas.rol(:'emp', 'Administrador') as rol_admin \gset

-- Último administrador (la verificación es diferida al final de la transacción;
-- en la prueba se fuerza inmediata para poder capturar el error).
set constraints all immediate;
prepare desactivar_admin as update public.membresias set activo = false where usuario_id = $1;
select throws_ok(format('execute desactivar_admin(%L)', :'admin'), '23514', null,
  'No se puede desactivar al último administrador');
select throws_ok(format($$ update public.roles set activo = false where id = %L $$, :'rol_admin'), '23514', null,
  'No se puede desactivar el único rol administrador en uso');
select throws_ok(
  format($$ delete from public.rol_permisos where rol_id = %L and permiso_codigo = 'roles.administrar' $$, :'rol_admin'),
  '23514', null, 'No se puede quitar roles.administrar al último administrador');

-- Rol "RRHH": puede administrar roles y usuarios, pero no tiene permisos de órdenes.
insert into public.roles (empresa_id, nombre) values (:'emp', 'RRHH') returning id as rol_rrhh \gset
insert into public.rol_permisos (rol_id, permiso_codigo, alcance) values
  (:'rol_rrhh', 'roles.ver', 'empresa'), (:'rol_rrhh', 'roles.administrar', 'empresa'),
  (:'rol_rrhh', 'usuarios.ver', 'empresa'), (:'rol_rrhh', 'usuarios.invitar', 'empresa'),
  (:'rol_rrhh', 'usuarios.editar', 'empresa');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'rrhh', :'emp', :'rol_rrhh');
reset role;

-- Escalada de privilegios
select pruebas.como(:'rrhh');
set local role authenticated;
select throws_ok(
  format($$ insert into public.rol_permisos (rol_id, permiso_codigo, alcance) values (%L, 'ordenes.ver', 'empresa') $$, :'rol_rrhh'),
  '42501', null, 'RRHH no puede darse un permiso que no tiene');
select throws_ok(
  format($$ insert into public.membresias (usuario_id, empresa_id, rol_id) values (%L, %L, %L) $$, :'nuevo', :'emp', :'rol_admin'),
  '42501', null, 'RRHH no puede asignar el rol Administrador (tiene más permisos que él)');
select lives_ok(
  format($$ insert into public.membresias (usuario_id, empresa_id, rol_id) values (%L, %L, %L) $$, :'nuevo', :'emp', :'rol_rrhh'),
  'RRHH sí puede asignar un rol con permisos que tiene');
select throws_ok(
  format($$ update public.usuarios set es_superadmin = true where id = %L $$, :'rrhh'),
  '42501', null, 'Nadie puede hacerse superadministrador desde la API');
select is_empty(
  format($$ update public.usuarios set activo = false where id = %L returning id $$, :'admin'),
  'Un usuario común no puede desactivar a otro usuario globalmente');
select throws_ok(
  format($$ update public.usuarios set activo = false where id = %L $$, :'rrhh'),
  '42501', null, 'Un usuario no puede cambiar su propio estado activo');
reset role;

select * from finish();
rollback;
