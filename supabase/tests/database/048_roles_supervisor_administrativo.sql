begin;
\ir ../helpers/comunes.psql
select plan(7);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('regional@a.test') as regional \gset
select pruebas.crear_usuario('adm@a.test') as administrativo \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Grupo A', :'admin_a') as emp_a \gset
select public.crear_empresa('Grupo B', :'admin_b') as emp_b \gset
reset role;

select isnt(pruebas.rol(:'emp_a', 'Coordinador regional'), null, 'Una empresa nueva trae el rol Supervisor regional');
select isnt(pruebas.rol(:'emp_a', 'Administrativo'), null, 'Una empresa nueva trae el rol Administrativo');
select is((select count(*)::int from public.rol_permisos where rol_id = pruebas.rol(:'emp_a', 'Coordinador regional') and alcance <> 'locales_asignados' and permiso_codigo <> 'formularios.ver'),
  0, 'El supervisor regional solo ve sus locales (los formularios son de toda la empresa, ADR 202)');

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Caballito');
insert into public.locales (empresa_id, nombre) values (:'emp_b', 'Otro grupo');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'regional', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional'))
  returning id as m_reg \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_reg', :'palermo'), (:'m_reg', :'belgrano');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'administrativo', :'emp_a', pruebas.rol(:'emp_a', 'Administrativo'));

select pruebas.como(:'regional');
set local role authenticated;
select is((select count(*)::int from public.locales), 2, 'El supervisor ve los dos locales a su cargo, no el resto');
select lives_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo) values (%L, %L, 'Pierde la canilla') $$, :'emp_a', :'belgrano'),
  'El supervisor carga un pedido en uno de sus locales');
reset role;

select pruebas.como(:'administrativo');
set local role authenticated;
select is((select count(*)::int from public.locales), 3, 'El administrativo ve todos los locales de su empresa');
select throws_ok(format($$ insert into public.locales (empresa_id, nombre) values (%L, 'Nuevo') $$, :'emp_a'),
  '42501', null, 'El administrativo no crea locales');
reset role;

select * from finish();
rollback;
