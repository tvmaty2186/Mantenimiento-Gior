begin;
\ir ../helpers/comunes.psql
select plan(6);

-- ADR 140: el administrador aprueba la suya si no hay otro administrador; el coordinador, no.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('coord.a@a.test') as coord \gset
select pruebas.crear_usuario('coord2.a@a.test') as coord2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
-- El trámite con aprobación sigue en la base aunque la pantalla ya no lo ofrezca (ADR 169).
update public.tipos_solicitud set requiere_aprobacion = true where empresa_id = :'emp_a';
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'))
  returning id as m1 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord2', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'))
  returning id as m2 \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m1', :'palermo'), (:'m2', :'palermo');
-- En esta empresa el coordinador también puede pedir (así se prueba la regla con alguien que no administra).
insert into public.rol_permisos (rol_id, permiso_codigo, alcance) values (pruebas.rol(:'emp_a', 'Jefe de área'), 'solicitudes.crear', 'empresa')
  on conflict do nothing;

-- El administrador pide; hay coordinadores que aprueban, pero están por debajo: la aprueba él.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null,
  jsonb_build_array(jsonb_build_object('descripcion', 'Barbijo', 'cantidad', 1))) as s1 \gset
select ok(public.puedo_aprobar_solicitud(:'s1'), 'El administrador ve Aprobar en la suya');
select is(public.cambiar_estado_solicitud(:'s1', 'aprobar', null, 1)::text, 'en_panol', 'Y la aprueba (sin stock va al pañol)');
reset role;

-- El coordinador pide: hay otro que aprueba, así que no se la aprueba solo.
select pruebas.como(:'coord');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null,
  jsonb_build_array(jsonb_build_object('descripcion', 'Gafas', 'cantidad', 1))) as s2 \gset
select ok(not public.puedo_aprobar_solicitud(:'s2'), 'El coordinador no aprueba la suya');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'aprobar', null, 1) $$, :'s2'),
  '42501', 'La pediste vos: la tiene que aprobar otra persona.', 'La base tampoco lo deja');
reset role;

-- La aprueba otro (el otro coordinador o el administrador).
select pruebas.como(:'coord2');
set local role authenticated;
select ok(public.puedo_aprobar_solicitud(:'s2'), 'Otro coordinador puede');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s2', 'aprobar', null, 1)::text, 'en_panol', 'El administrador la aprueba');
reset role;

select * from finish();
rollback;
