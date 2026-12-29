begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 169: pedidos sin autorización, entrega en un toque aunque no figure stock, y el técnico cierra lo que retira.
\set firma '''[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]'''
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset
select pruebas.crear_usuario('compras@a.test') as compras \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
update public.empresas set usa_stock = true where id = :'emp_a';
select is((select count(*)::int from public.tipos_solicitud where requiere_aprobacion), 0, 'Ningún tipo espera autorización');

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')), (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro')), (:'compras', :'emp_a', pruebas.rol(:'emp_a', 'Compras'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA', 'Guantes', 'epp', 'par') returning id as guantes \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'CAS', 'Casco', 'epp', 'u') returning id as casco \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Anexo', '{deposito}', -34.6, -58.4) returning id as anexo \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.6, -58.4) returning id as sitio \gset
insert into public.depositos (empresa_id, nombre, tipo) values (:'emp_a', 'Central', 'central') returning id as central \gset
select id as dep_anexo from public.depositos where sitio_id = :'anexo' \gset
select public.mover_stock(:'emp_a', 'ingreso', :'guantes', :'dep_anexo', 5, null, 'Compra');
reset role;

-- El técnico pide: entra listo para entregar, y el aviso dice quién necesita qué.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, true, 'Se rompieron', jsonb_build_array(
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 2), jsonb_build_object('articulo_id', :'casco', 'cantidad', 1))) as s1 \gset
select is((select estado::text from public.solicitudes where id = :'s1'), 'en_panol', 'Entra directo, aunque de casco no figure stock');
reset role;
select is((select titulo || '/' || cuerpo from public.notificaciones where entidad_id = :'s1' and usuario_id = :'panol'),
  'Urgente: tecnico necesita: 2 par Guantes, 1 u Casco/Se rompieron · SOL-000001', 'Al pañol le llega qué hace falta y para quién');

-- Lista única: quién, qué y cuánto dice el sistema que hay.
select pruebas.como(:'panol');
set local role authenticated;
select is((select x ->> 'para' || ' ' || (x -> 'items' -> 0 ->> 'stock') || ' ' || (x -> 'items' -> 1 ->> 'stock') from jsonb_array_elements(public.pedidos(:'emp_a')) x
  where x ->> 'id' = :'s1'), 'tecnico 5.00 0', 'El pedido trae sus renglones con el stock');
-- Un toque: todo, en mano, sin elegir depósito y sin que alcance el stock.
select public.entregar_solicitud(:'s1', null, null, null, null, null, (select version from public.solicitudes where id = :'s1')) as e1 \gset
select is((select estado::text from public.solicitudes where id = :'s1'), 'para_retirar', 'Entregado: falta la firma');
select is((select deposito_id from public.entregas_programadas where id = :'e1'), :'dep_anexo'::uuid, 'Sale del depósito que tiene');
select is((select x -> 'pendientes' -> 0 ->> 'id' from jsonb_array_elements(public.pedidos(:'emp_a')) x where x ->> 'id' = :'s1'), :'e1', 'La lista dice qué falta firmar');
select is((select count(*)::int from jsonb_array_elements(public.pedidos(:'emp_a')) x where x ->> 'clase' = 'entrega'), 0, 'La entrega de un pedido no aparece dos veces');
reset role;
select is(privado.saldo_stock(:'guantes', :'dep_anexo') || '/' || privado.saldo_stock(:'casco', :'dep_anexo'), '3.00/-1.00', 'Descuenta igual: el casco queda en -1');
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico'), 1, 'Al técnico le llega un solo aviso: el de firmar');

-- Deshacer.
select pruebas.como(:'panol');
set local role authenticated;
select public.cancelar_entrega_programada(:'e1', 'Se deshizo', 1);
select is((select estado::text from public.solicitudes where id = :'s1'), 'en_panol', 'Deshacer: vuelve a estar por resolver');
reset role;
select is(privado.saldo_stock(:'casco', :'dep_anexo'), 0::numeric, 'Y el stock vuelve');

-- Para retirar: el lugar sale del depósito, y lo cierra el técnico.
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_solicitud(:'s1', null, 'retiro', null, null, null, (select version from public.solicitudes where id = :'s1')) as e2 \gset
select is((select sitio_id from public.entregas_programadas where id = :'e2'), :'anexo'::uuid, 'Se retira donde está el depósito');
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select x ->> 'retira_en' from jsonb_array_elements(public.entregas_para_confirmar(:'emp_a')) x where x ->> 'id' = :'e2'), 'Anexo', 'La app le dice dónde');
select lives_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'e2', :firma), 'La firma sin que el pañol registre nada más');
select is((select estado::text from public.solicitudes where id = :'s1'), 'entregada', 'Pedido cerrado');
reset role;
select is(privado.saldo_stock(:'guantes', :'dep_anexo'), 3.00, 'Sale del depósito al firmar');

-- Cada cosa por su lado: se entrega lo que hay y lo que falta sigue en compras.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null, jsonb_build_array(
  jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1), jsonb_build_object('descripcion', 'Arnés', 'cantidad', 1))) as s2 \gset
reset role;
select id as i_gua from public.solicitud_items where solicitud_id = :'s2' and articulo_id is not null \gset
select pruebas.como(:'panol');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s2', 'a_compras', null, (select version from public.solicitudes where id = :'s2'))::text, 'en_compras', 'A compras, sin escribir por qué');
select public.entregar_solicitud(:'s2', jsonb_build_array(jsonb_build_object('item_id', :'i_gua', 'cantidad', 1)), 'en_mano', null, null, null,
  (select version from public.solicitudes where id = :'s2')) as e3 \gset
select is((select estado::text from public.solicitudes where id = :'s2'), 'en_compras', 'Lo que falta sigue en compras');
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.confirmar_entrega(:'e3', :firma::jsonb);
select is((select estado::text from public.solicitudes where id = :'s2'), 'en_compras', 'Firmada la primera parte, sigue esperando el resto');
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_solicitud(:'s2', null, null, null, null, null, (select version from public.solicitudes where id = :'s2')) as e4 \gset
select is((select estado::text from public.solicitudes where id = :'s2'), 'para_retirar', 'Llegó y se entrega directo desde compras');
reset role;

-- Rechazar y cancelar: también quien entrega; el técnico, solo lo suyo.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null, '[{"descripcion":"Lentes","cantidad":1}]') as s3 \gset
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, null, '[{"descripcion":"Faja","cantidad":1}]') as s4 \gset
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'rechazar', 'No', 2) $$, :'s3'), '42501', null, 'El técnico no rechaza');
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'cancelar', null, 2) $$, :'s3'), '42501', null, 'Ni cancela lo de otro');
select is(jsonb_array_length(public.pedidos(:'emp_a')), 0, 'Ni lo ve en la lista');
select throws_ok(format($$ select public.entregar_solicitud(%L, null, null, null, null, null, 2) $$, :'s3'), '42501', null, 'Ni entrega');
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s3', 'cancelar', null, (select version from public.solicitudes where id = :'s3'))::text, 'cancelada', 'Quien entrega cancela');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'rechazar', ' ', 2) $$, :'s4'), '22023', null, 'Rechazar lleva el motivo');
select is(public.cambiar_estado_solicitud(:'s4', 'rechazar', 'Ya tenés una', (select version from public.solicitudes where id = :'s4'))::text, 'rechazada', 'Y rechaza');
-- Entregar algo que nadie pidió: también está en la lista.
select public.registrar_entrega_en_mano(:'emp_a', :'tecnico2', null, null, '[{"descripcion":"Linterna","cantidad":1}]') as e5 \gset
select is((select x ->> 'clase' || '/' || (x ->> 'para') || '/' || (x ->> 'estado') from jsonb_array_elements(public.pedidos(:'emp_a')) x where x ->> 'id' = :'e5'),
  'entrega/tecnico2/para_retirar', 'Lo entregado sin pedido aparece igual');
select is((select count(*)::int from jsonb_array_elements(public.pedidos(:'emp_a', true)) x where x ->> 'id' in (:'s1', :'s3', :'s4')), 3, 'Los cerrados van aparte');
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select is(jsonb_array_length(public.pedidos(:'emp_a')), 1, 'El técnico ve solo lo suyo');
reset role;

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is(jsonb_array_length(public.pedidos(:'emp_a')) + jsonb_array_length(public.pedidos(:'emp_a', true)), 0, 'Aislamiento: otra empresa no ve nada');
select throws_ok(format($$ select privado.deposito_para(%L, '[]') $$, :'emp_a'), '42501', null, 'La elección del depósito es interna');
reset role;

select * from finish();
rollback;
