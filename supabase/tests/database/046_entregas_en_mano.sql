begin;
\ir ../helpers/comunes.psql
select plan(27);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
update public.usuarios set nombre = 'Juan', apellido = 'Pérez' where id = :'admin_a';
update public.usuarios set nombre = 'Tomás', apellido = 'Técnico' where id = :'tecnico';

select is((select usa_stock from public.empresas where id = :'emp_a'), false, 'Una empresa nueva arranca sin control de stock');

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad)
  values (:'emp_a', 'BOT-1', 'Botines de seguridad', 'epp', 'par') returning id as botines \gset

-- Sin control de stock: se entrega igual, sin depósito ni sitio.
select public.registrar_entrega_en_mano(:'emp_a', :'tecnico', null, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 1),
                    jsonb_build_object('descripcion', 'Pinza', 'categoria', 'herramienta', 'cantidad', 1))) as e1 \gset
select is((select modo || '/' || estado from public.entregas_programadas where id = :'e1'), 'en_mano/pendiente', 'Queda en mano, esperando que confirme');
select is((select sitio_id from public.entregas_programadas where id = :'e1'), null::uuid, 'No pide dónde retira');
select is((select count(*)::int from public.stock_movimientos where grupo_id = :'e1'), 0, 'Sin control de stock no mueve stock');
reset role;

select is((select titulo from public.notificaciones where usuario_id = :'tecnico' and tipo = 'entrega.para_confirmar' and entidad_id = :'e1'),
  'Juan Pérez te entregó: 1 par Botines de seguridad, 1 u Pinza', 'Al técnico le llega quién le entregó qué');

-- Retiro en el pañol: el sitio sigue siendo obligatorio.
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(format($$ select public.guardar_entrega_programada(%L, null, %L, null, null, '[{"descripcion":"X","cantidad":1}]') $$,
  :'emp_a', :'tecnico'), '23514', null, 'Para retirar hay que elegir dónde');
-- Quien entrega no puede confirmar por el técnico.
select throws_ok(format($$ select public.confirmar_entrega(%L, '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]') $$, :'e1'),
  '42501', null, 'Solo el técnico confirma su entrega');
reset role;

-- Otro técnico tampoco.
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.confirmar_entrega(%L, '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]') $$, :'e1'),
  '42501', null, 'Otro técnico no la confirma');
select is((select count(*)::int from public.entregas_programadas where id = :'e1'), 0, 'Otro técnico no la ve');
select is(jsonb_array_length(public.entregas_para_confirmar(:'emp_a')), 0, 'Otro técnico no la tiene para confirmar');
reset role;

-- El técnico confirma con su firma.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.entregas_programadas where id = :'e1'), 1, 'El técnico ve su entrega');
select is((select x->>'entrega' || ': ' || (x->'items'->0->>'nombre') || ' ' || (x->'items'->0->>'unidad')
           from jsonb_array_elements(public.entregas_para_confirmar(:'emp_a')) x where x->>'id' = :'e1'),
  'Juan Pérez: Botines de seguridad par', 'La app muestra quién le entregó y qué');
select throws_ok(format($$ select public.confirmar_entrega(%L, null) $$, :'e1'), '22023', 'Falta tu firma.', 'Sin firma no confirma');
select lives_ok(format($$ select public.confirmar_entrega(%L, '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]') $$, :'e1'),
  'El técnico confirma y firma');
select is((select estado::text from public.entregas_programadas where id = :'e1'), 'entregada', 'Queda entregada');
select throws_ok(format($$ select public.confirmar_entrega(%L, '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]') $$, :'e1'),
  '22023', null, 'No se confirma dos veces');
select is(jsonb_array_length(public.entregas_para_confirmar(:'emp_a')), 0, 'Confirmada, ya no queda para confirmar');
reset role;
select is((select nombre_recibe || ' / ' || (entregado_por = :'admin_a')::text from public.entrega_recepciones where entrega_id = :'e1'),
  'Tomás Técnico / true', 'La constancia guarda quién recibió y quién entregó');
select ok(exists (select 1 from public.notificaciones where usuario_id = :'admin_a' and tipo = 'entrega.recibida' and entidad_id = :'e1'),
  'A quien entregó le avisa que el técnico confirmó');

-- Con control de stock: descuenta del depósito, y vuelve si el técnico dice que no la recibió.
update public.empresas set usa_stock = true where id = :'emp_a';
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as deposito \gset
select public.mover_stock(:'emp_a', 'ingreso', :'botines', :'deposito', 5);
-- ADR 169: sin elegir depósito sale del que tiene, y se entrega aunque el sistema diga que no alcanza.
select public.registrar_entrega_en_mano(:'emp_a', :'tecnico', null, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 9))) as e3 \gset
select is((select deposito_id from public.entregas_programadas where id = :'e3'), :'deposito'::uuid, 'El depósito se elige solo');
reset role;
select is(privado.saldo_stock(:'botines', :'deposito'), -4::numeric, 'Entrega más de lo que figura: queda en negativo');
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cancelar_entrega_programada(:'e3', 'Se deshizo', 1);
select public.registrar_entrega_en_mano(:'emp_a', :'tecnico', :'deposito', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 2))) as e2 \gset
reset role;
select is(privado.saldo_stock(:'botines', :'deposito'), 3::numeric, 'Descontó 2 pares del depósito');

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.rechazar_entrega(%L, '') $$, :'e2'), '22023', 'Contá qué pasó.', 'Para rechazar hay que decir qué pasó');
select lives_ok(format($$ select public.rechazar_entrega(%L, 'No me dieron nada') $$, :'e2'), 'El técnico dice que no la recibió');
reset role;
select is(privado.saldo_stock(:'botines', :'deposito'), 5::numeric, 'El stock vuelve al depósito');
select ok(exists (select 1 from public.notificaciones where usuario_id = :'admin_a' and tipo = 'entrega.rechazada' and entidad_id = :'e2'),
  'A quien entregó le avisa que no la recibió');

-- Otra empresa no registra entregas acá.
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.registrar_entrega_en_mano(%L, %L, null, null, '[{"descripcion":"X","cantidad":1}]') $$,
  :'emp_a', :'tecnico'), '42501', null, 'Otra empresa no registra entregas');
reset role;

select * from finish();
