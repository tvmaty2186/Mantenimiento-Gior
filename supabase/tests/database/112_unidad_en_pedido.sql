begin;
\ir ../helpers/comunes.psql
select plan(4);

-- ADR 189: la unidad de un renglón sin artículo la elige quien pide.
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
update public.empresas set usa_stock = true where id = :'emp_a';
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA', 'Guantes', 'epp', 'par') returning id as guantes \gset
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'insumo', null, null, null, false, null, jsonb_build_array(
  jsonb_build_object('descripcion', 'Cemento', 'cantidad', 2, 'unidad', 'kg'),
  jsonb_build_object('descripcion', 'Tornillos', 'cantidad', 1),
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1, 'unidad', 'kg'),
  jsonb_build_object('descripcion', 'Cinta', 'cantidad', 1, 'unidad', '   '))) as s1 \gset
reset role;
select is((select unidad from public.solicitud_items where solicitud_id = :'s1' and orden = 0), 'kg', 'Sin artículo: guarda la unidad elegida');
select is((select unidad from public.solicitud_items where solicitud_id = :'s1' and orden = 1), 'u', 'Sin unidad (app vieja): queda en u');
select is((select unidad from public.solicitud_items where solicitud_id = :'s1' and orden = 2), 'par', 'Con artículo: manda la unidad del artículo');
select is((select unidad from public.solicitud_items where solicitud_id = :'s1' and orden = 3), 'u', 'Unidad en blanco: queda en u');

select * from finish();
rollback;
