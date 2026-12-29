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

select * from finish();
rollback;
