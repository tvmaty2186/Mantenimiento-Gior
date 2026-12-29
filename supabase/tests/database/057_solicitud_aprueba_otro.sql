begin;
\ir ../helpers/comunes.psql
select plan(7);

-- ADR 103: quien pide no se aprueba la solicitud si hay otra persona que pueda aprobarla.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin2.a@a.test') as admin2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
-- El trámite con aprobación sigue en la base aunque la pantalla ya no lo ofrezca (ADR 169).
update public.tipos_solicitud set requiere_aprobacion = true where empresa_id = :'emp_a';

-- Única persona que aprueba: puede aprobar lo que pidió (si no, quedaría trabado).
select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null,
  jsonb_build_array(jsonb_build_object('descripcion', 'Guantes', 'cantidad', 2))) as s1 \gset
select is((select estado::text from public.solicitudes where id = :'s1'), 'nueva', 'Pide aprobación');
select ok(public.puedo_aprobar_solicitud(:'s1'), 'Sola en la empresa: puede aprobar la suya');
select is(public.cambiar_estado_solicitud(:'s1', 'aprobar', null, 1)::text, 'en_panol', 'Sola en la empresa: la aprueba');

-- Con otra persona que aprueba, la suya la aprueba la otra.
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'admin2', :'emp_a', pruebas.rol(:'emp_a', 'Gerente'));
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null,
  jsonb_build_array(jsonb_build_object('descripcion', 'Barbijos', 'cantidad', 5))) as s2 \gset
select ok(not public.puedo_aprobar_solicitud(:'s2'), 'Con otra persona: no puede aprobar la suya');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'aprobar', null, 1) $$, :'s2'),
  '42501', 'La pediste vos: la tiene que aprobar otra persona.', 'No se aprueba a sí misma');
reset role;

select pruebas.como(:'admin2');
set local role authenticated;
select ok(public.puedo_aprobar_solicitud(:'s2'), 'La otra persona puede');
select is(public.cambiar_estado_solicitud(:'s2', 'aprobar', null, 1)::text, 'en_panol', 'La otra persona la aprueba');
reset role;

select * from finish();
rollback;
