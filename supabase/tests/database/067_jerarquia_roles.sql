begin;
\ir ../helpers/comunes.psql
select plan(15);

-- ADR 116: el coordinador gestiona usuarios, pero solo de roles menores que el suyo.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin2@a.test') as admin2 \gset
select pruebas.crear_usuario('coord1@a.test') as coord1 \gset
select pruebas.crear_usuario('coord2@a.test') as coord2 \gset
select pruebas.crear_usuario('tecnico@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
-- Como en Gior: el Coordinador gestiona usuarios y tiene lo que tienen los roles menores.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select pruebas.rol(:'emp_a', 'Coordinador'), v.p, 'empresa'
from (values ('usuarios.invitar'), ('usuarios.editar'), ('usuarios.desactivar'), ('tickets.crear'),
             ('tickets.firmar_conformidad'), ('solicitudes.crear'), ('herramientas.ver'), ('ordenes.ejecutar'),
             ('recorridas.iniciar'), ('equipos.crear')) v(p);
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'admin2', :'emp_a', pruebas.rol(:'emp_a', 'Administrador')) returning id as m_admin2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'coord1', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador')) returning id as m_coord1 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'coord2', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador')) returning id as m_coord2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')) returning id as m_tec \gset
reset role;

select pruebas.como(:'coord1');
set local role authenticated;
select ok((select array_agg(nombre) from public.roles_asignables(:'emp_a'))
          @> array['Encargado de local', 'Supervisor regional', 'Técnico'], 'El coordinador da los roles menores');
select ok(not ((select array_agg(nombre) from public.roles_asignables(:'emp_a')) && array['Administrador', 'Coordinador']),
          'No da su mismo rol ni uno mayor');
select throws_ok(format($$ select public.invitar_usuario(%L, 'nuevo@a.test', 'Nuevo', %L, '{}') $$,
  :'emp_a', pruebas.rol(:'emp_a', 'Coordinador')), '42501', null, 'No invita a alguien de su mismo rol');
select lives_ok(format($$ select public.invitar_usuario(%L, 'nuevo@a.test', 'Nuevo', %L, '{}') $$,
  :'emp_a', pruebas.rol(:'emp_a', 'Técnico')), 'Invita a un técnico');
select lives_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, 1) $$,
  :'m_tec', pruebas.rol(:'emp_a', 'Supervisor regional'), :'palermo'), 'Cambia de rol a un técnico');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, '{}', false, 1) $$,
  :'m_coord2', pruebas.rol(:'emp_a', 'Coordinador')), '42501', null, 'No desactiva a otro coordinador');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, '{}', false, 1) $$,
  :'m_admin2', pruebas.rol(:'emp_a', 'Administrador')), '42501', null, 'No desactiva a un administrador');
select throws_ok(format($$ update public.membresias set activo = false where id = %L $$, :'m_admin2'),
  '42501', null, 'Tampoco directo en la tabla');
select throws_ok(format($$ insert into public.membresia_locales (membresia_id, local_id) values (%L, %L) $$, :'m_coord2', :'palermo'),
  '42501', null, 'No cambia los locales de otro coordinador');
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'coord2'),
  '42501', null, 'No pide enlace ni contraseña para otro coordinador');
select lives_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'tec'), 'Sí para quien tiene un rol menor');
select is((select array_agg(usuario_id order by usuario_id) from public.usuarios_empresa(:'emp_a') where gestionable),
  array[:'tec']::uuid[], 'La lista marca a quién puede gestionar');
select ok(not privado.puede_editar_legajo(:'emp_a', :'admin2'), 'No edita el legajo de un administrador');
reset role;

-- El administrador sigue como antes: da su mismo rol y gestiona a otro administrador.
select pruebas.como(:'admin_a');
set local role authenticated;
select ok((select array_agg(nombre) from public.roles_asignables(:'emp_a')) @> array['Administrador', 'Coordinador'],
          'El administrador da cualquier rol');
select lives_ok(format($$ select public.guardar_membresia(%L, %L, '{}', false, 1) $$,
  :'m_admin2', pruebas.rol(:'emp_a', 'Administrador')), 'El administrador desactiva a otro administrador');
reset role;

select * from finish();
rollback;
