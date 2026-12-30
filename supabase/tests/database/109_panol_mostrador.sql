begin;
\ir ../helpers/comunes.psql
select plan(30);

\set firma '''[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60]],[[100,100],[110,110],[120,120],[130,130],[140,140],[150,150]]]'''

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

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as dep \gset
reset role;

select pruebas.como(:'panol');
set local role authenticated;
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (:'emp_a', 'TAL-01', 'Taladro', :'dep') returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (:'emp_a', 'PIN-01', 'Pinza', :'dep') returning id as pinza \gset
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (:'emp_a', 'MAN-01', 'Manómetro', :'dep') returning id as mano \gset
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id, modalidad) values (:'emp_a', 'ESC-01', 'Escalera', :'dep', 'asignacion') returning id as escalera \gset

-- Varias de una vez: todas o ninguna.
select throws_ok(format($$ select public.entregar_herramientas(%L, array[]::uuid[], 'prestamo', null, null) $$, :'tecnico'),
  '22023', null, 'Pide al menos una herramienta');
select throws_ok(format($$ select public.entregar_herramientas(%L, array[%L, %L]::uuid[], 'prestamo', null, null) $$, :'tecnico', :'taladro', :'taladro'),
  '22023', null, 'No acepta repetidas');
select throws_ok(format($$ select public.entregar_herramientas(%L, array[%L, %L]::uuid[], 'prestamo', null, null) $$, :'tecnico', :'taladro', :'escalera'),
  '22023', null, 'Si una no se puede, falla');
select is((select estado::text from public.herramientas where id = :'taladro'), 'disponible', 'Y no se entrega ninguna');
select throws_ok(format($$ select public.entregar_herramientas(%L, array[%L]::uuid[], 'prestamo', null, null, '[]'::jsonb) $$, :'tecnico', :'taladro'),
  '22023', null, 'Una firma vacía no sirve');

-- Sin firma en el mostrador: firma en su app (le llega un aviso por cada una).
select array_length(public.entregar_herramientas(:'tecnico', array[:'taladro', :'pinza']::uuid[], 'prestamo', null, 'Obra'), 1) as n \gset
select is(:'n'::int, 2, 'Entrega las dos');
select is((select count(*)::int from public.asignaciones_herramienta where tecnico_id = :'tecnico' and confirmada_en is null and devuelta_en is null), 2,
  'Quedan esperando su firma');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'herramienta.entregada'), 2, 'Le llega un aviso por cada una');

-- Con firma en el mostrador: queda firmada y no le pide firmar en la app.
select pruebas.como(:'panol');
set local role authenticated;
select (public.entregar_herramientas(:'tecnico', array[:'mano']::uuid[], 'asignacion', null, null, :firma::jsonb))[1] as asig_mano \gset
select isnt((select confirmada_en from public.asignaciones_herramienta where id = :'asig_mano'), null, 'Firmó en el mostrador');
select is((select count(*)::int from public.herramienta_movimientos where asignacion_id = :'asig_mano' and tipo = 'recepcion' and firma is not null
           and comentario like 'Firmó en el mostrador%'), 1, 'La firma queda en el historial, aclarando dónde firmó');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'herramienta.entregada'), 2, 'No le pide firmar en la app');
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'entrega.recibida'), 1, 'Le avisa qué firmó');

-- Devolución y deshacer.
select pruebas.como(:'panol');
set local role authenticated;
select id as asig_taladro from public.asignaciones_herramienta where herramienta_id = :'taladro' and devuelta_en is null \gset
select public.devolver_herramienta(:'asig_taladro', 'ok', null);
select is((select estado::text from public.herramientas where id = :'taladro'), 'disponible', 'Devuelta queda disponible');
select public.deshacer_devolucion(:'asig_taladro');
select is((select estado::text from public.herramientas where id = :'taladro'), 'prestada', 'Al deshacer vuelve a estar prestada');
select is((select devuelta_en from public.asignaciones_herramienta where id = :'asig_taladro'), null, 'La asignación vuelve a estar abierta');
select is((select count(*)::int from public.herramienta_movimientos where asignacion_id = :'asig_taladro' and tipo in ('devolucion', 'devolucion_anulada')), 2,
  'El historial conserva la devolución y agrega que se deshizo');
select throws_ok(format($$ select public.deshacer_devolucion(%L) $$, :'asig_taladro'), '22023', null, 'No se deshace dos veces');
-- Corregida: ahora volvió dañada.
select public.devolver_herramienta(:'asig_taladro', 'danada', 'Mecha rota');
select is((select estado::text from public.herramientas where id = :'taladro'), 'en_reparacion', 'Se registra de nuevo bien');
-- Si después pasó otra cosa, no se deshace.
select public.cambiar_estado_herramienta(:'taladro', 'disponible', null, (select version from public.herramientas where id = :'taladro'));
select throws_ok(format($$ select public.deshacer_devolucion(%L) $$, :'asig_taladro'), '22023', null, 'Con otro movimiento después, no se deshace');

-- Devolución firmada en el mostrador.
select public.devolver_herramienta_firmada(:'asig_mano', 'ok', null, :firma::jsonb);
select isnt((select devolucion_firmada_en from public.asignaciones_herramienta where id = :'asig_mano'), null, 'La devolución queda firmada');
select throws_ok(format($$ select public.deshacer_devolucion(%L) $$, :'asig_mano'), '22023', null, 'Firmada, ya no se deshace');
select id as asig_pinza from public.asignaciones_herramienta where herramienta_id = :'pinza' and devuelta_en is null \gset
select throws_ok(format($$ select public.devolver_herramienta_firmada(%L, 'ok', null, %L::jsonb) $$, :'asig_pinza', :firma),
  '22023', null, 'Si nunca firmó que la recibió, se devuelve sin firma');
reset role;

-- Otros no pueden.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.entregar_herramientas(%L, array[%L]::uuid[], 'prestamo', null, null) $$, :'tecnico', :'taladro'),
  '42501', null, 'El técnico no se entrega a sí mismo');
select throws_ok(format($$ select public.deshacer_devolucion(%L) $$, :'asig_taladro'), '42501', null, 'El técnico no deshace devoluciones');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.entregar_herramientas(%L, array[%L]::uuid[], 'prestamo', null, null) $$, :'tecnico', :'pinza'),
  '42501', null, 'Otra empresa no entrega herramientas ajenas');
reset role;

-- Stock: varios renglones de una vez, todo o nada.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'BUR-1', 'Burlete', 'repuesto', 'm') returning id as burlete \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GAS-1', 'Gas R404', 'insumo', 'kg') returning id as gas \gset
select is(public.mover_stock_varios(:'emp_a', 'ingreso', :'dep', null, 'Remito 123', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'burlete', 'cantidad', 12), jsonb_build_object('articulo_id', :'gas', 'cantidad', 3))),
  2, 'Ingresa los dos renglones');
select throws_like(format($$ select public.mover_stock_varios(%L, 'egreso', %L, null, null, null,
  jsonb_build_array(jsonb_build_object('articulo_id', %L, 'cantidad', 1), jsonb_build_object('articulo_id', %L, 'cantidad', 50))) $$,
  :'emp_a', :'dep', :'burlete', :'gas'), 'Gas R404: No hay stock suficiente%', 'Si un renglón no alcanza, dice cuál');
reset role;
select is(privado.saldo_stock(:'burlete', :'dep'), 12::numeric, 'Y no descuenta ninguno');
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(format($$ select public.mover_stock_varios(%L, 'ingreso', %L, null, null, null,
  jsonb_build_array(jsonb_build_object('articulo_id', %L, 'cantidad', 1), jsonb_build_object('articulo_id', %L, 'cantidad', 2))) $$,
  :'emp_a', :'dep', :'gas', :'gas'), '22023', null, 'No acepta un artículo repetido');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.mover_stock_varios(%L, 'ingreso', %L, null, null, null,
  jsonb_build_array(jsonb_build_object('articulo_id', %L, 'cantidad', 1))) $$, :'emp_a', :'dep', :'gas'),
  '42501', null, 'Otra empresa no mueve stock ajeno');
reset role;

select * from finish();
rollback;
