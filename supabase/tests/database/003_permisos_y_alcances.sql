begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin@a.test') as admin \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin') as emp \gset
insert into public.locales (empresa_id, nombre) values (:'emp', 'Palermo') returning id as local_1 \gset
insert into public.locales (empresa_id, nombre) values (:'emp', 'Belgrano') returning id as local_2 \gset
reset role;

-- El administrador da de alta al encargado (con un local) y al técnico.
select pruebas.como(:'admin');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'encargado', :'emp', pruebas.rol(:'emp', 'Encargado de local')) returning id as memb_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'memb_enc', :'local_1');
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'tecnico', :'emp', pruebas.rol(:'emp', 'Técnico'));
reset role;

-- Encargado: alcance "locales asignados"
select pruebas.como(:'encargado');
set local role authenticated;
select results_eq($$ select nombre from public.locales $$, array['Palermo'],
  'El encargado ve solo su local asignado');
select ok(exists (select 1 from public.mis_permisos(:'emp') where permiso = 'tickets.crear' and alcance = 'locales_asignados'),
  'mis_permisos devuelve el alcance del encargado');
select ok(not exists (select 1 from public.mis_permisos(:'emp') where permiso = 'roles.administrar'),
  'El encargado no tiene roles.administrar');
reset role;

-- Técnico: ve todos los locales (plantilla: locales.ver empresa)
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.locales), 2, 'El técnico ve los locales de la empresa');
reset role;

-- Quitar un permiso al rol Técnico bloquea el acceso en la base, no solo en la pantalla.
select pruebas.como(:'admin');
set local role authenticated;
select pruebas.rol(:'emp', 'Técnico') as rol_tec \gset
select version as v_tec from public.roles where id = :'rol_tec' \gset
select lives_ok(
  format($$ select public.guardar_permisos_rol(%L,
    (select jsonb_agg(jsonb_build_object('permiso', permiso_codigo, 'alcance', alcance))
       from public.rol_permisos where rol_id = %L and permiso_codigo <> 'locales.ver'), %s) $$,
    :'rol_tec', :'rol_tec', :'v_tec'),
  'El administrador quita locales.ver al rol Técnico');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.locales), 0, 'Sin locales.ver, el técnico ya no ve locales');
reset role;

-- Alcance no permitido por el permiso
select pruebas.como(:'admin');
set local role authenticated;
select throws_ok(
  format($$ insert into public.rol_permisos (rol_id, permiso_codigo, alcance) values (%L, 'roles.administrar', 'propio') $$, :'rol_tec'),
  '22023', null, 'No se puede asignar un alcance que el permiso no admite');

-- Bloqueo optimista: guardar con una versión vieja falla.
select throws_ok(
  format($$ select public.guardar_permisos_rol(%L, '[]'::jsonb, %s) $$, :'rol_tec', :'v_tec'),
  '40001', null, 'Guardar con una versión desactualizada da conflicto');

-- Desactivar la membresía corta el acceso.
update public.membresias set activo = false where usuario_id = :'encargado' and empresa_id = :'emp';
reset role;
select pruebas.como(:'encargado');
set local role authenticated;
select is((select count(*)::int from public.locales), 0, 'Con la membresía desactivada no ve nada');
reset role;

select * from finish();
rollback;
