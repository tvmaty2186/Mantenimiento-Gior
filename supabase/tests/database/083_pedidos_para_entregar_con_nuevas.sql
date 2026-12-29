-- ADR 141: Pedidos para entregar muestra también las solicitudes "Nueva", con sus renglones y si se pueden aprobar.
begin;
\ir ../helpers/comunes.psql
select plan(6);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
-- El trámite con aprobación sigue en la base aunque la pantalla ya no lo ofrezca (ADR 169).
update public.tipos_solicitud set requiere_aprobacion = true where empresa_id = :'emp_a';

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
-- El administrador pide dos cosas sin artículo del catálogo (como en producción).
select public.crear_solicitud(:'emp_a', 'epp', :'admin_a', null, null, false, null,
  jsonb_build_array(jsonb_build_object('descripcion', 'Gafas de seguridad', 'cantidad', 1),
                    jsonb_build_object('descripcion', 'Barbijo', 'cantidad', 1))) as sol \gset
select is((select estado::text from public.solicitudes where id = :'sol'), 'nueva', 'Queda esperando aprobación');
select is((select x ->> 'estado' from jsonb_array_elements(public.solicitudes_para_entregar(:'emp_a')) x where x ->> 'id' = :'sol'),
  'nueva', 'Aparece en Pedidos para entregar aunque esté Nueva');
select is((select jsonb_array_length(x -> 'items') from jsonb_array_elements(public.solicitudes_para_entregar(:'emp_a')) x
           where x ->> 'id' = :'sol'), 2, 'Con todos sus renglones');
select is((select (x ->> 'puedo_aprobar')::boolean from jsonb_array_elements(public.solicitudes_para_entregar(:'emp_a')) x
           where x ->> 'id' = :'sol'), true, 'El administrador (único) la puede aprobar desde ahí');
select public.cambiar_estado_solicitud(:'sol', 'aprobar', null, 1);
select is((select (x ->> 'puedo_aprobar')::boolean from jsonb_array_elements(public.solicitudes_para_entregar(:'emp_a')) x
           where x ->> 'id' = :'sol'), false, 'Aprobada: ya no se aprueba, se entrega');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is(jsonb_array_length(public.solicitudes_para_entregar(:'emp_a')), 0, 'Aislamiento: otra empresa no ve nada');
reset role;

select * from finish();
rollback;
