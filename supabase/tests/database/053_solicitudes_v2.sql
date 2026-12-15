begin;
\ir ../helpers/comunes.psql
select plan(29);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset
select pruebas.crear_usuario('panol2@a.test') as panol2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

-- Cada empresa nueva trae Pañol y Compras, y un tipo por categoría.
select is((select string_agg(nombre || '/' || funcion, ',' order by nombre) from public.areas_solicitud where empresa_id = :'emp_a'),
  'Compras/compras,Pañol/entrega', 'Áreas iniciales');
select is((select count(*)::int from public.tipos_solicitud where empresa_id = :'emp_a'), 7, 'Tipos iniciales');

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol2', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA-01', 'Guantes', 'epp', 'par') returning id as guantes \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'LAM-01', 'Lámpara LED', 'repuesto', 'u') returning id as lampara \gset
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as central \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.6, -58.4) returning id as sitio \gset
insert into public.locales (empresa_id, codigo, nombre) values (:'emp_a', 'L1', 'Local 1') returning id as local1 \gset
select id as compras_area from public.areas_solicitud where empresa_id = :'emp_a' and funcion = 'compras' \gset
select id as tipo_epp from public.tipos_solicitud where empresa_id = :'emp_a' and categoria = 'epp' \gset
-- Un área nueva con integrante y un tipo que no pide aprobación y lleva el local.
select public.guardar_area_solicitud(:'emp_a', null, 'Suministro', 'entrega', true, array[:'panol2']::uuid[]) as suministro \gset
select public.guardar_tipo_solicitud(:'emp_a', null, 'Lámparas', 'repuesto', false, true, :'suministro', true) as tipo_lamp \gset
select throws_ok(format($$ select public.guardar_area_solicitud(%L, null, 'suministro', 'compras', true, null) $$, :'emp_a'),
  '23505', 'Ya hay un área con ese nombre.', 'Nombre de área sin repetir');
select throws_ok(format($$ select public.guardar_area_solicitud(%L, null, 'Otra', 'entrega', true, array[%L]::uuid[]) $$, :'emp_a', :'admin_b'),
  '22023', 'Elegí personas activas de la empresa.', 'Integrantes de la empresa');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.guardar_tipo_solicitud(%L, null, 'X', 'epp', true, false, %L, true) $$, :'emp_a', :'compras_area'),
  '42501', null, 'El técnico no configura');
select is((select count(*)::int from public.tipos_solicitud), 8, 'El técnico ve los tipos para pedir');
select throws_ok(format($$ select public.crear_solicitud_v2(%L, %L, null, null, null, false, null, '[{"descripcion":"x","cantidad":1}]') $$, :'emp_a', :'tipo_lamp'),
  '22023', 'Este tipo de pedido lleva el local.', 'El tipo pide el local');
-- Sin aprobación pasa directo a su área (aunque no haya control de stock).
select public.crear_solicitud_v2(:'emp_a', :'tipo_lamp', null, :'local1', null, false, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'lampara', 'cantidad', 3))) as s1 \gset
select is((select estado::text || '/' || (area_id = :'suministro')::text from public.solicitudes where id = :'s1'), 'en_panol/true',
  'Sin aprobación: directo al área del tipo');
-- La forma vieja (la usa la app) sigue andando por categoría.
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 4))) as s2 \gset
select is((select tipo_id from public.solicitudes where id = :'s2'), :'tipo_epp'::uuid, 'Por categoría toma su tipo');
select ok(privado.puede_subir_entidad('solicitud', :'s2', :'emp_a'), 'Quien la pidió sube fotos');
reset role;

select is((select count(*)::int from public.notificaciones where entidad_id = :'s1' and tipo = 'solicitud.panol'), 1, 'Avisa solo a los integrantes del área');
select is((select usuario_id from public.notificaciones where entidad_id = :'s1' and tipo = 'solicitud.panol'), :'panol2'::uuid, 'El integrante recibe el aviso');

select pruebas.como(:'tecnico2');
set local role authenticated;
select ok(not privado.puede_subir_entidad('solicitud', :'s2', :'emp_a'), 'Otro técnico no sube fotos');
reset role;

-- Sin control de stock: aprobar manda al área del tipo (pañol), aunque no haya existencias cargadas.
select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s2', 'aprobar', null, 1)::text, 'en_panol', 'Sin control de stock: al pañol');
select is((select count(*)::int from public.stock_reservas), 0, 'Sin control de stock no reserva');
reset role;

-- Con control de stock: reserva y descuenta.
update public.empresas set usa_stock = true where id = :'emp_a';
select pruebas.como(:'admin_a');
set local role authenticated;
select public.mover_stock(:'emp_a', 'ingreso', :'guantes', :'central', 10, null, 'Compra');
select public.crear_solicitud(:'emp_a', 'epp', :'tecnico', null, null, false, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 6))) as s3 \gset
select public.crear_solicitud(:'emp_a', 'epp', :'tecnico2', null, null, false, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 6))) as s4 \gset
select is(public.cambiar_estado_solicitud(:'s3', 'aprobar', null, 1)::text, 'en_panol', 'Hay 10: al pañol');
select is((select cantidad from public.stock_reservas where solicitud_id = :'s3' and liberada_en is null), 6.00, 'Reserva lo pedido');
select is(public.cambiar_estado_solicitud(:'s4', 'aprobar', null, 1)::text, 'en_compras', 'Quedan 4 libres: a compras');
select is((select area_id from public.solicitudes where id = :'s4'), :'compras_area'::uuid, 'Queda en el área de compras');
-- Pasar a otra área.
select is(public.derivar_solicitud(:'s3', :'compras_area', 'Mejor comprarlos', 2)::text, 'en_compras', 'Derivar a compras');
select is((select liberada_motivo from public.stock_reservas where solicitud_id = :'s3'), 'compras', 'Al pasar a compras libera');
select is(public.derivar_solicitud(:'s3', :'suministro', null, 3)::text, 'en_panol', 'Y volver a un área de entrega');
reset role;

-- En mano: descuenta al registrarla. Para retirar: al firmar.
select pruebas.como(:'panol');
set local role authenticated;
select throws_ok(format($$ select public.preparar_entrega_solicitud(%L, null, null, 4, 'en_mano', null) $$, :'s3'),
  '22023', 'Elegí de qué depósito sale.', 'Con stock pide el depósito');
select public.preparar_entrega_solicitud(:'s3', null, null, 4, 'en_mano', :'central') as ent3 \gset
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 4.00, 'En mano: sale del depósito al registrarla');
select pruebas.como(:'panol');
set local role authenticated;
select is((select count(*)::int from public.stock_reservas where solicitud_id = :'s3' and liberada_en is null), 0, 'Y ya no queda reservado');
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.confirmar_entrega(:'ent3', '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]'::jsonb);
select is((select estado::text from public.solicitudes where id = :'s3'), 'entregada', 'Al confirmar queda entregada');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.mover_stock(:'emp_a', 'ingreso', :'guantes', :'central', 10, null, 'Compra');
select public.derivar_solicitud(:'s4', (select id from public.areas_solicitud where nombre = 'Pañol' and empresa_id = :'emp_a'), 'Llegaron', 2);
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select public.preparar_entrega_solicitud(:'s4', :'sitio', null, 3, 'retiro', :'central') as ent4 \gset
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 14.00, 'Para retirar: todavía no sale');
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_programada(:'ent4', 'Técnico Dos', null, true);
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 8.00, 'Al firmar sale del depósito');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tipos_solicitud) + (select count(*)::int from public.stock_reservas), 7,
  'Aislamiento: la empresa B ve solo sus tipos');
reset role;

select * from finish();
rollback;
