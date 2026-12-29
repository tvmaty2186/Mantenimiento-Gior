begin;
\ir ../helpers/comunes.psql
select plan(29);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset
select pruebas.crear_usuario('compras@a.test') as compras \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'compras', :'emp_a', pruebas.rol(:'emp_a', 'Compras'));
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA-01', 'Guantes', 'epp', 'par') returning id as guantes \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'CAM-01', 'Camisa', 'ropa', 'u') returning id as camisa \gset
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as central \gset
select public.mover_stock(:'emp_a', 'ingreso', :'guantes', :'central', 10, null, 'Compra');
select public.mover_stock(:'emp_a', 'ingreso', :'camisa', :'central', 5, null, 'Compra');
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.6, -58.4) returning id as sitio \gset
reset role;
-- La empresa lleva el control de stock (ADR 083).
update public.empresas set usa_stock = true where id = :'emp_a';
-- El trámite con aprobación sigue en la base aunque la pantalla ya no lo ofrezca (ADR 169).
update public.tipos_solicitud set requiere_aprobacion = true where empresa_id = :'emp_a';

-- El técnico pide guantes (hay stock) y camisas con una gorra (la gorra no está en el catálogo).
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'epp', null, null, null, false, 'Se rompieron',
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 2))) as s1 \gset
select public.crear_solicitud(:'emp_a', 'ropa', null, null, null, true, null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'camisa', 'cantidad', 2, 'talle', 'L'),
                    jsonb_build_object('descripcion', 'Gorra', 'cantidad', 1))) as s2 \gset
select throws_ok(format($$ select public.crear_solicitud(%L, 'epp', %L, null, null, false, null, '[{"descripcion":"x","cantidad":1}]') $$, :'emp_a', :'tecnico2'),
  '42501', null, 'El técnico pide solo para él');
select throws_ok(format($$ select public.crear_solicitud(%L, 'epp', null, null, null, false, null, '[]') $$, :'emp_a'),
  '22023', null, 'Al menos un renglón');
select throws_ok(format($$ select public.crear_solicitud(%L, 'epp', null, null, null, false, null, '[{"descripcion":"x","cantidad":0}]') $$, :'emp_a'),
  '22023', null, 'Cantidad mayor que cero');
select is((select count(*)::int from public.solicitudes), 2, 'El técnico ve sus solicitudes');
select is((select string_agg(descripcion || '/' || unidad, ',' order by orden) from public.solicitud_items where solicitud_id = :'s2'),
  'Camisa/u,Gorra/u', 'Los renglones guardan el nombre');
select is((select count(*)::int from public.catalogo_solicitudes(:'emp_a')), 2, 'El técnico ve el catálogo para pedir');
select throws_ok(format($$ update public.solicitudes set estado = 'entregada' where id = %L $$, :'s1'), '42501', null, 'No cambia el estado a mano');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'aprobar', null, 1) $$, :'s1'), '42501', null, 'El técnico no aprueba');
reset role;

select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.solicitudes), 0, 'Otro técnico no ve las solicitudes ajenas');
reset role;

select is((select count(*)::int from public.notificaciones where entidad_id = :'s1' and tipo = 'solicitud.nueva' and usuario_id in (:'coord', :'admin_a')), 2,
  'Avisa a quien aprueba');
select is((select numero from public.solicitudes where id = :'s1'), 1::bigint, 'Numeración por empresa');

-- Aprobar: va al sector del tipo; la falta de stock no lo manda a compras (ADR 169).
select pruebas.como(:'coord');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s1', 'aprobar', null, 1)::text, 'en_panol', 'Con stock: al pañol');
select is(public.cambiar_estado_solicitud(:'s2', 'aprobar', null, 1)::text, 'en_panol', 'Sin stock en el sistema también al pañol');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'aprobar', null, 2) $$, :'s1'), '42501', null, 'No se aprueba dos veces');
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s2', 'a_compras', null, 2)::text, 'en_compras', 'El pañol la pasa a compras sin escribir nada');
reset role;
select is((select count(*)::int from public.notificaciones where entidad_id = :'s1' and tipo = 'solicitud.panol' and usuario_id = :'panol'), 1, 'Aviso al pañol');
select is((select count(*)::int from public.notificaciones where entidad_id = :'s2' and tipo = 'solicitud.compras' and usuario_id = :'compras'), 1, 'Aviso a compras');
select is((select count(*)::int from public.notificaciones where entidad_id = :'s2' and tipo = 'solicitud.estado' and usuario_id = :'tecnico'), 2, 'Aviso al técnico');

-- Compras: comenta y avisa que llegó.
select pruebas.como(:'compras');
set local role authenticated;
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'comentar', '  ', 3) $$, :'s2'), '22023', null, 'Comentario obligatorio');
select is(public.cambiar_estado_solicitud(:'s2', 'comentar', 'Pedido al proveedor', 3)::text, 'en_compras', 'Comentar no cambia el estado');
select is(public.cambiar_estado_solicitud(:'s2', 'a_panol', 'Llegaron', 3)::text, 'en_panol', 'Compras la pasa al pañol');
reset role;

-- Pañol prepara la entrega; el técnico firma.
select pruebas.como(:'panol');
set local role authenticated;
select public.preparar_entrega_solicitud(:'s1', :'sitio', null, 2, 'retiro', :'central') as ent \gset
select is((select estado::text from public.solicitudes where id = :'s1'), 'para_retirar', 'Queda para retirar');
select is((select count(*)::int from public.entregas_programadas_items where entrega_id = :'ent'), 1, 'La entrega lleva los renglones');
select throws_ok(format($$ select public.cambiar_estado_solicitud(%L, 'cancelar', null, 3) $$, :'s1'), '42501', null, 'Con una entrega en camino no se cancela');
select pruebas.dar_y_firmar(:'ent');
select is((select estado::text from public.solicitudes where id = :'s1'), 'entregada', 'Al firmar queda entregada');
-- Cancelar la entrega devuelve la solicitud al pañol.
select public.preparar_entrega_solicitud(:'s2', :'sitio', 'Retirar mañana', 4, 'retiro', :'central') as ent2 \gset
select public.cancelar_entrega_programada(:'ent2', 'Se mojó la caja', 1);
select is((select estado::text from public.solicitudes where id = :'s2'), 'en_panol', 'Entrega cancelada: vuelve al pañol');
reset role;

select is((select count(*)::int from public.solicitud_historial where solicitud_id = :'s2'), 7, 'Historial completo');
select throws_ok(format($$ delete from public.solicitud_historial where solicitud_id = %L $$, :'s2'), '42501', null, 'El historial no se borra');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.solicitudes) + (select count(*)::int from public.solicitud_items), 0,
  'Aislamiento: la empresa B no ve solicitudes de A');
reset role;

select * from finish();
rollback;
