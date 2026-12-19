begin;
\ir ../helpers/comunes.psql
select plan(29);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
update public.empresas set usa_stock = true where id = :'emp_a';

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA-01', 'Guantes', 'epp', 'par') returning id as guantes \gset
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as central \gset
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.6, -58.4) returning id as sitio \gset
select public.mover_stock(:'emp_a', 'ingreso', :'guantes', :'central', 10, null, 'Compra');
-- 10 pares de guantes y 2 linternas (sin artículo del catálogo).
select public.crear_solicitud(:'emp_a', 'epp', :'tecnico', null, null, false, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 10),
                    jsonb_build_object('descripcion', 'Linterna', 'cantidad', 2))) as sol \gset
select public.cambiar_estado_solicitud(:'sol', 'aprobar', null, 1);
-- Las linternas no están en el catálogo (va a compras); ya llegaron: al pañol.
select public.derivar_solicitud(:'sol', (select id from public.areas_solicitud where nombre = 'Pañol' and empresa_id = :'emp_a'), 'Llegaron', 2);
reset role;
select id as i_gua from public.solicitud_items where solicitud_id = :'sol' and articulo_id is not null \gset
select id as i_lin from public.solicitud_items where solicitud_id = :'sol' and articulo_id is null \gset

select is((select estado::text from public.solicitudes where id = :'sol'), 'en_panol', 'Aprobada: en el pañol');

-- Primera entrega parcial, para retirar: 4 pares y 1 linterna.
select pruebas.como(:'panol');
set local role authenticated;
select throws_ok(format($$ select public.entregar_solicitud(%L, '[{"item_id": "%s", "cantidad": 11}]', 'retiro', %L, %L, null,
    (select version from public.solicitudes where id = %L)) $$, :'sol', :'i_gua', :'sitio', :'central', :'sol'),
  '22023', 'De Guantes falta entregar 10.', 'No se entrega más de lo que falta');
select throws_ok(format($$ select public.entregar_solicitud(%L, '[{"item_id": "%s", "cantidad": 0}]', 'retiro', %L, %L, null,
    (select version from public.solicitudes where id = %L)) $$, :'sol', :'i_gua', :'sitio', :'central', :'sol'),
  '22023', 'No queda nada para entregar: poné cuánto sale de cada renglón.', 'Algo tiene que salir');
select throws_ok(format($$ select public.entregar_solicitud(%L, '[{"item_id": "%s", "cantidad": 1}]', 'retiro', %L, %L, null,
    (select version from public.solicitudes where id = %L)) $$, :'sol', gen_random_uuid(), :'sitio', :'central', :'sol'),
  '22023', 'Elegí renglones de esta solicitud.', 'Solo renglones de la solicitud');
select public.entregar_solicitud(:'sol',
  jsonb_build_array(jsonb_build_object('item_id', :'i_gua', 'cantidad', 4), jsonb_build_object('item_id', :'i_lin', 'cantidad', 1)),
  'retiro', :'sitio', :'central', null, (select version from public.solicitudes where id = :'sol')) as ent1 \gset
select is((select estado::text from public.solicitudes where id = :'sol'), 'en_panol', 'Parcial: sigue en el pañol');
select is((select count(*)::int from public.solicitud_entregas where entrega_id = :'ent1'), 2, 'Queda qué renglones salieron');
select throws_ok(format($$ select public.guardar_entrega_programada(%L, %L, %L, %L, null, '[{"descripcion": "Otra cosa", "cantidad": 1}]', 1) $$,
    :'emp_a', :'ent1', :'tecnico', :'sitio'),
  '22023', 'Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud.', 'La entrega de una solicitud no se edita');
reset role;
select ok((select comentario like 'Entrega ENT-%Guantes: 4 par; Linterna: 1 u. Falta: Guantes: 6 par; Linterna: 1 u.%'
           from public.solicitud_historial where solicitud_id = :'sol' and comentario like 'Entrega ENT-%'),
  'El historial dice qué salió y qué falta');
select is(privado.saldo_stock(:'guantes', :'central'), 10.00, 'Para retirar: todavía no sale del depósito');
select is((select sum(cantidad) from public.stock_reservas where solicitud_id = :'sol' and liberada_en is null), 10.00,
  'La reserva sigue cubriendo lo que no salió');
select is((select count(*)::int from public.notificaciones where entidad_id = :'sol' and usuario_id = :'tecnico' and titulo like '%entrega parcial'), 1,
  'Al técnico le llega la entrega parcial');

-- Segunda, en mano: el resto. Lo que falta queda en camino: lista para retirar.
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_solicitud(:'sol', null, 'en_mano', null, :'central', null,
  (select version from public.solicitudes where id = :'sol')) as ent2 \gset
select is((select estado::text from public.solicitudes where id = :'sol'), 'para_retirar', 'Todo en camino: lista para retirar');
select is((select entrega_id from public.solicitudes where id = :'sol'), :'ent2'::uuid, 'Apunta a la última entrega');
select is((select jsonb_agg(x -> 'items') from jsonb_array_elements(public.solicitudes_para_entregar(:'emp_a')) x
           where x ->> 'id' = :'sol') -> 0 -> 0 ->> 'en_camino', '10.00', 'Para entregar: muestra lo que está en camino');
select throws_ok(format($$ select public.entregar_solicitud(%L, null, 'en_mano', null, %L, null,
    (select version from public.solicitudes where id = %L)) $$, :'sol', :'central', :'sol'),
  '22023', 'No queda nada para entregar: poné cuánto sale de cada renglón.', 'Ya no queda nada por preparar');
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 4.00, 'En mano: sale al registrarla');
select is((select sum(cantidad) from public.stock_reservas where solicitud_id = :'sol' and liberada_en is null), 4.00,
  'La reserva baja a lo que todavía está en el depósito');

-- El técnico dice que no la recibió: vuelve el stock y la solicitud vuelve al pañol.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.rechazar_entrega(:'ent2', 'No me llegó');
select is((select estado::text from public.solicitudes where id = :'sol'), 'en_panol', 'Entrega rechazada: vuelve al pañol');
select is((select jsonb_agg(c) from public.entregas_de_solicitud(:'sol') c) -> 0 ->> 'estado', 'pendiente',
  'Quien la pidió ve sus entregas');
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 10.00, 'El stock vuelve');

-- Firma la primera: salen 4 pares del depósito.
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_programada(:'ent1', 'Técnico', null, true);
reset role;
select is(privado.saldo_stock(:'guantes', :'central'), 6.00, 'Al firmar sale lo que se retiró');
select is((select entregada::text || '/' || en_camino::text || '/' || falta::text from privado.cantidades_solicitud(:'sol')
           where item_id = :'i_gua'), '4.00/0/6.00', 'Entregado, en camino y falta');

-- Y la última vez, todo lo que falta (como antes): queda entregada.
select pruebas.como(:'panol');
set local role authenticated;
select public.preparar_entrega_solicitud(:'sol', :'sitio', null, (select version from public.solicitudes where id = :'sol'), 'retiro', :'central') as ent3 \gset
select public.entregar_programada(:'ent3', 'Técnico', null, true);
reset role;
select is((select estado::text from public.solicitudes where id = :'sol'), 'entregada', 'Todo firmado: entregada');
select is((select count(*)::int from public.stock_reservas where solicitud_id = :'sol' and liberada_en is null), 0, 'Sin reservas');
select is(privado.saldo_stock(:'guantes', :'central'), 0.00, 'Salió todo lo pedido');

-- La app del técnico ve sus cantidades; otra empresa no.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select entregada::text || '/' || falta::text from public.cantidades_de_solicitudes(array[:'sol']::uuid[]) where item_id = :'i_gua'),
  '10.00/0.00', 'El técnico ve lo entregado de su pedido');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.cantidades_de_solicitudes(array[:'sol']::uuid[])), 0, 'Otra empresa no ve las cantidades');
reset role;

-- Inmutable y aislado.
select throws_ok(format($$ delete from public.solicitud_entregas where entrega_id = %L $$, :'ent1'), null, 'No se borra');
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.solicitud_entregas) + jsonb_array_length(public.solicitudes_para_entregar(:'emp_a')), 0,
  'Aislamiento: la empresa B no ve las entregas de la A');
reset role;

select * from finish();
rollback;
