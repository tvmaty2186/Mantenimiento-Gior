begin;
\ir ../helpers/comunes.psql
select plan(28);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador'));

-- Sitios de la gestión: el pañol y el taller están en el mismo lugar; la oficina, en otro.
insert into public.sitios (empresa_id, nombre, tipos, lat, lng, radio_m)
  values (:'emp_a', 'Taller Barracas', '{panol,taller,panol}', -34.640000, -58.380000, 100) returning id as taller, tipos::text as tipos \gset
select is(:'tipos'::text, '{taller,panol}', 'Un sitio puede ser pañol y taller a la vez (sin repetir)');
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Oficina Centro', '{oficina}', -34.603700, -58.381600)
  returning id as oficina \gset
select throws_ok(
  format($$ insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (%L, 'Sin tipo', '{}', 0, 0) $$, :'emp_a'),
  '23514', null, 'Un sitio tiene al menos un tipo');

-- Seguimiento: apagado por defecto. Se prende todo el día, todos los días (para la prueba).
insert into public.config_seguimiento (empresa_id, activo, dias, hora_desde, hora_hasta)
  values (:'emp_a', true, '{1,2,3,4,5,6,7}', '00:00', '00:00');
reset role;

-- El pañol (Coordinador no) programa una entrega para el técnico en el taller.
select pruebas.como(:'panol');
set local role authenticated;
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'GUA-1', 'Guantes de nitrilo', 'epp', 'caja')
  returning id as guantes \gset
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico', :'taller', 'Para la obra de Palermo',
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 2),
                    jsonb_build_object('descripcion', 'Pinza amperométrica', 'categoria', 'herramienta', 'cantidad', 1))) as entrega \gset
select is((select count(*)::int from public.entregas_programadas_items where entrega_id = :'entrega'), 2, 'La entrega se guarda con sus ítems');
select throws_ok(
  format($$ select public.guardar_entrega_programada(%L, null, %L, %L, null, '[]') $$, :'emp_a', :'tecnico', :'taller'),
  '22023', 'Cargá entre 1 y 50 cosas para entregar.', 'Sin ítems no hay entrega');
select throws_ok(
  format($$ select public.guardar_entrega_programada(%L, null, %L, %L, null, '[{"cantidad": 1}]') $$, :'emp_a', :'tecnico', :'taller'),
  '22023', 'Cada renglón lleva un artículo o una descripción.', 'Cada ítem dice qué es');
select throws_ok(
  format($$ select public.guardar_entrega_programada(%L, null, %L, %L, null, '[{"descripcion": "x", "cantidad": 1}]') $$, :'emp_a', :'panol', :'taller'),
  '22023', 'Elegí un técnico de la empresa.', 'Solo se programa para técnicos');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select is((select titulo from public.notificaciones where tipo = 'entrega.asignada'), 'Tenés cosas para retirar',
  'El técnico recibe el aviso de la entrega');
select ok((select cuerpo from public.notificaciones where tipo = 'entrega.asignada') like '%2 caja Guantes de nitrilo, 1 u Pinza amperométrica%',
  'El aviso dice qué tiene que retirar');
select is((select count(*)::int from public.entregas_programadas), 1, 'El técnico ve su entrega');
select is((select count(*)::int from public.sitios), 2, 'El técnico ve los sitios (para saber adónde ir)');

-- Posiciones.
select is(public.registrar_ubicacion(:'emp_a', -34.6100, -58.4000, 10) ->> 'guardada', 'true', 'Lejos: se guarda la posición');
select is((select count(*)::int from public.notificaciones where tipo = 'entrega.cerca'), 0, 'Lejos: no hay aviso');
select is(public.registrar_ubicacion(:'emp_a', -34.6101, -58.4001, 10) ->> 'motivo', 'muy_seguido',
  'Dos posiciones de seguimiento en menos de 20 s: la segunda no se guarda');
select is((public.registrar_ubicacion(:'emp_a', -34.640300, -58.380000, 15, null, 'accion') ->> 'avisos')::int, 1,
  'Al llegar al taller (a 33 m) avisa por la entrega pendiente');
select is((select titulo from public.notificaciones where tipo = 'entrega.cerca'), 'Estás en Taller Barracas: retirá tu entrega',
  'El técnico recibe "retirá tu entrega"');
select is((public.registrar_ubicacion(:'emp_a', -34.640200, -58.380000, 15, null, 'accion') ->> 'avisos')::int, 0,
  'No vuelve a avisar enseguida');
select is((public.registrar_ubicacion(:'emp_a', -34.640000, -58.380000, 15, null, 'accion', true) ->> 'avisos')::int, 0,
  'Una ubicación simulada no avisa');
select throws_ok(
  format($$ update public.ubicaciones_tecnico set lat = 0 where usuario_id = %L $$, :'tecnico'),
  '42501', null, 'Las ubicaciones no se editan');
select throws_ok(
  format($$ insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, origen, registrada_en)
            values (%L, %L, 0, 0, 'accion', now()) $$, :'emp_a', :'tecnico'),
  '42501', null, 'Ni se insertan por fuera de la función');
select throws_ok(
  format($$ select public.registrar_ubicacion(%L, 0, 0, 10) $$, :'emp_b'),
  '42501', 'No sos parte de la empresa.', 'No se registra en otra empresa');
update public.notificaciones set leida_en = now() where tipo = 'entrega.asignada';
select isnt((select leida_en from public.notificaciones where tipo = 'entrega.asignada'), null, 'El técnico marca sus avisos como leídos');
reset role;

select pruebas.como(:'panol');
set local role authenticated;
select is((select titulo from public.notificaciones where tipo = 'entrega.cerca'), 'tecnico está en Taller Barracas',
  'Quien cargó la entrega recibe "está en el taller"');
select is((select count(*)::int from public.ubicaciones_tecnico), 0, 'El pañol no ve las ubicaciones');
select isnt(public.entregar_programada(:'entrega', 'Tomás', '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]'), null,
  'Entrega con la firma del técnico');
select is((select estado::text from public.entregas_programadas where id = :'entrega'), 'entregada', 'La entrega queda cerrada');
reset role;

-- Otro técnico no ve la entrega ajena; el coordinador ve las ubicaciones; la empresa B no ve nada.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.entregas_programadas) + (select count(*)::int from public.notificaciones), 0,
  'Otro técnico no ve entregas ni avisos ajenos');
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select is((select count(*)::int from public.ubicaciones_tecnico), 4, 'El coordinador ve el recorrido del técnico');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.sitios) + (select count(*)::int from public.ubicaciones_tecnico)
          + (select count(*)::int from public.entregas_programadas) + (select count(*)::int from public.config_seguimiento), 0,
  'Aislamiento: la empresa B no ve sitios, ubicaciones, entregas ni configuración de A');
reset role;

select * from finish();
rollback;
