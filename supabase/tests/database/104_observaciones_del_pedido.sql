begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 167: cada renglón guarda observaciones, también con un artículo del catálogo.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA', 'Guantes', 'epp', 'par') returning id as guantes \gset

select pruebas.como(:'admin_a');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null, jsonb_build_array(
  jsonb_build_object('articulo_id', :'guantes', 'descripcion', null, 'cantidad', 2, 'observaciones', '  Los de puño largo '),
  jsonb_build_object('articulo_id', null, 'descripcion', 'Antiparras', 'cantidad', 1, 'observaciones', '   '),
  jsonb_build_object('articulo_id', null, 'descripcion', 'Casco', 'cantidad', 1, 'observaciones', repeat('x', 200)),
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1))) as sol \gset
select results_eq(format('select descripcion, observaciones from public.solicitud_items where solicitud_id = %L order by orden', :'sol'),
  $$ values ('Guantes', 'Los de puño largo'), ('Antiparras', null), ('Casco', repeat('x', 120)), ('Guantes', null) $$,
  'El artículo conserva su nombre y las observaciones van aparte');
select is((select public.solicitudes_para_entregar(:'emp_a') -> 0 -> 'items' -> 0 ->> 'observaciones'), 'Los de puño largo', 'El pañol las ve en Pedidos para entregar');
select is((select jsonb_array_length(public.solicitudes_para_entregar(:'emp_a') -> 0 -> 'items')), 4, 'Siguen estando todos los renglones');
select pruebas.como(:'admin_b');
select is_empty('select 1 from public.solicitud_items', 'Otra empresa no las ve');
reset role;

-- La entrega armada desde la solicitud lleva lo que aclaró quien pidió, y el técnico lo ve antes de firmar.
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.como(null);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select pruebas.como(:'juan');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null, jsonb_build_array(
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1, 'observaciones', 'Zurdo'))) as sol2 \gset
select pruebas.como(:'admin_a');
select public.cambiar_estado_solicitud(:'sol2', 'aprobar', null, (select version from public.solicitudes where id = :'sol2'));
select public.cambiar_estado_solicitud(:'sol2', 'a_panol', null, (select version from public.solicitudes where id = :'sol2'))
 where (select estado from public.solicitudes where id = :'sol2') <> 'en_panol';
select public.entregar_solicitud(:'sol2', null, 'en_mano', null, null, null, (select version from public.solicitudes where id = :'sol2')) as ent \gset
select public.registrar_entrega_en_mano(:'emp_a', :'juan', null, null, jsonb_build_array(
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1, 'observaciones', ' Par nuevo '),
  jsonb_build_object('articulo_id', null, 'descripcion', 'Taladro', 'cantidad', 1))) as ent2 \gset
select results_eq(format('select observaciones from public.entregas_programadas_items where entrega_id in (%L, %L) order by observaciones nulls last', :'ent', :'ent2'),
  $$ values ('Par nuevo'), ('Zurdo'), (null) $$, 'Las entregas guardan las observaciones, vengan o no de una solicitud');
select pruebas.como(:'juan');
select set_eq(format($$ select i ->> 'observaciones' from jsonb_array_elements(public.entregas_para_confirmar(%L)) e, jsonb_array_elements(e -> 'items') i $$, :'emp_a'),
  $$ values ('Par nuevo'), ('Zurdo'), (null) $$, 'El técnico las ve antes de firmar');
reset role;
select is((select privado.items_entrega(:'ent') -> 0 ->> 'observaciones'), 'Zurdo', 'Y quedan en la constancia');

select * from finish();
rollback;
