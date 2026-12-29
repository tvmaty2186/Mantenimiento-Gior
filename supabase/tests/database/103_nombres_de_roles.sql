begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 166: los roles cambian de nombre y las funciones los encuentran por la clave de su plantilla.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('reg@a.test') as reg \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select set_eq($$ select nombre, clave from public.roles where es_plantilla and clave is not null $$,
  $$ values ('Gerente', 'administrador'), ('Jefe de área', 'coordinador'), ('Coordinador regional', 'supervisor_regional') $$,
  'Las plantillas tienen el nombre nuevo y su clave');
select is_empty($$ select 1 from public.roles where nombre in ('Administrador', 'Coordinador', 'Supervisor regional') $$, 'No queda ningún nombre viejo');
select is(privado.rol_base(pruebas.rol(:'emp_a', 'Coordinador regional')), 'supervisor_regional', 'El rol de la empresa toma la clave de su plantilla');
select is(privado.rol_base(pruebas.rol(:'emp_a', 'Técnico')), null, 'Un rol sin clave da null');

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'reg', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_reg \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_reg', :'palermo');

-- La empresa les pone otro nombre: todo sigue andando.
update public.roles set nombre = 'Zonal' where id = pruebas.rol(:'emp_a', 'Coordinador regional');
update public.roles set nombre = 'Dueña' where id = pruebas.rol(:'emp_a', 'Gerente');
select pruebas.como(:'admin_a');
set local role authenticated;
select results_eq(format('select usuario_id from public.tecnicos_del_local(%L) where referente', :'palermo'), format('values (%L::uuid)', :'reg'),
  'El referente del local se encuentra aunque el rol cambie de nombre');
select throws_ok(format('update public.roles set clave = %L where empresa_id = %L and nombre = %L', 'otra', :'emp_a', 'Zonal'), '23514', null,
  'La clave es solo de las plantillas');
select pruebas.como(:'super');
select is((select array_length(administradores, 1) from public.empresas_gior() where id = :'emp_a'), 1, 'Se sigue sabiendo quién administra la empresa');
reset role;

select * from finish();
rollback;
