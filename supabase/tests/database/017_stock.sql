begin;
\ir ../helpers/comunes.psql
select plan(20);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('compras@a.test') as compras \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'compras', :'emp_a', pruebas.rol(:'emp_a', 'Compras'));
reset role;

-- El pañol arma el catálogo y los depósitos.
select pruebas.como(:'panol');
set local role authenticated;
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad, stock_minimo)
  values (:'emp_a', 'bur-01', 'Burlete de cámara', 'repuesto', 'm', 5) returning id as burlete, codigo as cod \gset
select is(:'cod'::text, 'BUR-01', 'El código se guarda en mayúsculas');
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as central \gset
insert into public.depositos (empresa_id, nombre, tipo, tecnico_id) values (:'emp_a', 'Camioneta Tomás', 'movil_tecnico', :'tecnico')
  returning id as movil \gset
select throws_ok(
  format($$ insert into public.depositos (empresa_id, nombre, tipo) values (%L, 'Caja', 'movil_tecnico') $$, :'emp_a'),
  '23514', null, 'El depósito móvil tiene que tener técnico');
select throws_ok(
  format($$ insert into public.depositos (empresa_id, nombre, tipo, tecnico_id) values (%L, 'Caja B', 'movil_tecnico', %L) $$, :'emp_a', :'admin_b'),
  '23514', 'El técnico no es de la empresa.', 'El técnico del depósito móvil es de la empresa');

-- Movimientos.
select isnt(public.mover_stock(:'emp_a', 'ingreso', :'burlete', :'central', 10, null, 'Compra'), null, 'Ingresa 10 m');
select throws_ok(
  format($$ select public.mover_stock(%L, 'egreso', %L, %L, 12) $$, :'emp_a', :'burlete', :'central'),
  '22023', 'No hay stock suficiente en el depósito (hay 10).', 'No sale más de lo que hay');
select isnt(public.mover_stock(:'emp_a', 'transferencia', :'burlete', :'central', 4, :'movil', 'Para la camioneta'), null,
  'Pasa 4 m a la camioneta');
select set_eq(
  format($$ select deposito_id, cantidad from public.stock_saldos where articulo_id = %L $$, :'burlete'),
  format($$ values (%L::uuid, 6.00::numeric), (%L::uuid, 4.00::numeric) $$, :'central', :'movil'),
  'Los saldos quedan 6 y 4');
select is((select count(distinct grupo_id)::int from public.stock_movimientos where tipo::text like 'transferencia%'), 1,
  'Las dos patas de la transferencia comparten el grupo');
select throws_ok(
  format($$ select public.mover_stock(%L, 'transferencia', %L, %L, 1, %L) $$, :'emp_a', :'burlete', :'central', :'central'),
  '22023', 'Elegí otro depósito activo como destino.', 'No se transfiere al mismo depósito');
select throws_ok(
  format($$ select public.mover_stock(%L, 'ajuste', %L, %L, 5) $$, :'emp_a', :'burlete', :'central'),
  '22023', 'Contá el motivo del ajuste.', 'El ajuste pide motivo');
select isnt(public.mover_stock(:'emp_a', 'ajuste', :'burlete', :'central', 5.5, null, 'Recuento mensual'), null, 'Ajuste por recuento');
select is((select cantidad from public.stock_saldos where articulo_id = :'burlete' and deposito_id = :'central'), 5.50::numeric,
  'El saldo queda en lo contado');
select is((select cantidad from public.stock_movimientos where tipo = 'ajuste'), -0.50::numeric, 'Se guarda la diferencia');
select is(public.mover_stock(:'emp_a', 'ajuste', :'burlete', :'central', 5.5, null, 'Recuento otra vez'), null,
  'Un recuento igual al saldo no registra nada');
select throws_ok(
  format($$ update public.stock_movimientos set cantidad = 100 where articulo_id = %L $$, :'burlete'),
  '42501', null, 'Los movimientos no se editan');
select throws_ok(
  format($$ insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, grupo_id, registrado_por)
            values (%L, %L, %L, 'ingreso', 100, gen_random_uuid(), %L) $$, :'emp_a', :'burlete', :'central', :'panol'),
  '42501', null, 'Ni se insertan por fuera de la función');
reset role;

-- Compras ve el stock, pero no lo mueve.
select pruebas.como(:'compras');
set local role authenticated;
select is((select count(*)::int from public.stock_saldos), 2, 'Compras ve los saldos');
select throws_ok(
  format($$ select public.mover_stock(%L, 'ingreso', %L, %L, 1) $$, :'emp_a', :'burlete', :'central'),
  '42501', 'No tenés permiso para mover stock.', 'Compras no mueve stock');
reset role;

-- El técnico no ve el stock de la empresa (por ahora).
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.stock_movimientos), 0, 'El técnico no ve movimientos');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.articulos) + (select count(*)::int from public.stock_saldos), 0,
  'La empresa B no ve artículos ni saldos de la A');
reset role;

select * from finish();
rollback;
