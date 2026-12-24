begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 155: vehículos por día y cuadrillas en vivo. Quién los elige, uno por vez, quién ve ubicaciones y aislamiento.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('sup@a.test') as sup \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.crear_usuario('pedro@a.test') as pedro \gset
select pruebas.crear_usuario('maria@a.test') as maria \gset
select pruebas.crear_usuario('luis@a.test') as luis \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.locales (empresa_id, nombre, lat, lng, radio_m, ubicacion_origen, ubicacion_estado) values (:'emp_a', 'Palermo', -34.58, -58.42, 100, 'panel', 'validada') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador')),
  (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'pedro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'maria', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'luis', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Supervisor regional')) returning id as m_sup \gset
insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (:'emp_a', :'m_sup', :'maria'), (:'emp_a', :'m_sup', :'luis');

-- ---- La lista
select pruebas.como(:'coord');
set local role authenticated;
insert into public.vehiculos (empresa_id, nombre, patente, modelo) values (:'emp_a', 'Kangoo 1', 'AB123CD', 'Renault Kangoo') returning id as k1 \gset
insert into public.vehiculos (empresa_id, nombre) values (:'emp_a', 'Partner 2') returning id as p2 \gset
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre) values (%L, 'kangoo 1') $$, :'emp_a'), '23505', null, 'No repite el nombre');
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre, patente) values (%L, 'Otra', 'AB123CD') $$, :'emp_a'), '23505', null, 'Ni la patente');
select throws_ok(format($$ insert into public.vehiculo_usos (empresa_id, vehiculo_id, fecha, usuario_id) values (%L, %L, privado.hoy_ar(), %L) $$, :'emp_a', :'k1', :'juan'), '42501', null, 'Los usos, solo con la función');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.vehiculos), 2, 'El técnico ve la lista');
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre) values (%L, 'Mía') $$, :'emp_a'), '42501', null, 'Pero no carga vehículos');
select throws_ok(format($$ select public.cuadrillas_en_vivo(%L) $$, :'emp_a'), '42501', null, 'Ni ve dónde están los demás');
reset role;
select pruebas.como(:'enc');
set local role authenticated;
select is((select count(*)::int from public.vehiculos), 0, 'El encargado no ve vehículos');
select throws_ok(format($$ select public.cuadrillas_en_vivo(%L) $$, :'emp_a'), '42501', null, 'Ni ubicaciones');
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, null, %L) $$, :'emp_a', :'k1', :'enc'), '42501', null, 'Ni elige vehículo');
reset role;

-- ---- El técnico que anda solo elige el suyo
select pruebas.como(:'juan');
set local role authenticated;
select public.asignar_vehiculo(:'emp_a', :'k1', null, :'juan');
select is(public.mi_cuadrilla(:'emp_a') -> 'vehiculo' ->> 'nombre', 'Kangoo 1', 'Lo ve en su tarjeta');
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, null, %L) $$, :'emp_a', :'p2', :'pedro'), '42501', null, 'No elige por otro');
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, null, %L, privado.hoy_ar() + 1) $$, :'emp_a', :'p2', :'juan'), '22023', null, 'Ni para mañana');
reset role;
select pruebas.como(:'pedro');
set local role authenticated;
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, null, %L) $$, :'emp_a', :'k1', :'pedro'), '22023', null, 'No le saca el vehículo a otro');
select ok(public.mi_cuadrilla(:'emp_a') -> 'vehiculos' -> 0 ->> 'lo_tiene' is not null, 'Ve quién lo tiene');
reset role;

-- ---- Entra a una cuadrilla y lo aporta
select pruebas.como(:'pedro');
set local role authenticated;
select public.armar_cuadrilla(:'emp_a', array[:'juan']::uuid[]) as c1 \gset
reset role;
select id as i_juan from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and usuario_id = :'juan' \gset
select pruebas.como(:'juan');
set local role authenticated;
select public.responder_cuadrilla(:'i_juan', true);
select is(public.mi_cuadrilla(:'emp_a') -> 'cuadrillas' -> 0 -> 'vehiculo' ->> 'nombre', 'Kangoo 1', 'El vehículo pasa a la cuadrilla');
select is(public.mi_cuadrilla(:'emp_a') -> 'cuadrillas' -> 0 -> 'vehiculo' ->> 'conductor_id', :'juan', 'Y maneja él');
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, null, %L) $$, :'emp_a', :'p2', :'juan'), '22023', null, 'En cuadrilla no elige uno para él solo');
reset role;
select pruebas.como(:'maria');
set local role authenticated;
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, %L) $$, :'emp_a', :'p2', :'c1'), '42501', null, 'Un tercero no toca la cuadrilla');
reset role;

-- ---- Coordinación lo pasa a otra: uno por vez
select pruebas.como(:'coord');
set local role authenticated;
select public.armar_cuadrilla(:'emp_a', array[:'maria', :'luis']::uuid[]) as c2 \gset
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, %L, null, null, %L) $$, :'emp_a', :'k1', :'c2', :'juan'), '22023', null, 'Maneja alguien de la cuadrilla');
select public.asignar_vehiculo(:'emp_a', :'k1', :'c2', null, null, :'maria');
select is((select count(*)::int from public.vehiculo_usos where vehiculo_id = :'k1' and hasta is null), 1, 'Queda en una sola');
select is((select cuadrilla_id from public.vehiculo_usos where vehiculo_id = :'k1' and hasta is null), :'c2'::uuid, 'En la nueva');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'juan' and titulo = 'Hoy ya no llevás Kangoo 1'), 1, 'Le avisa al que lo tenía');
select is((select count(*)::int from public.notificaciones where usuario_id = :'maria' and titulo = 'Hoy llevás Kangoo 1'), 1, 'Y al que lo lleva');

-- ---- Supervisor regional: los suyos
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, %L) $$, :'emp_a', :'p2', :'c1'), '42501', null, 'No toca cuadrillas ajenas');
select public.asignar_vehiculo(:'emp_a', :'p2', :'c2');
select is((select count(*)::int from public.vehiculo_usos where cuadrilla_id = :'c2' and hasta is null), 1, 'Una cuadrilla, un vehículo');
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre) values (%L, 'Mía') $$, :'emp_a'), '42501', null, 'No carga vehículos');
reset role;

-- ---- Quien maneja se va; la cuadrilla termina y el vehículo queda libre
select pruebas.como(:'coord');
set local role authenticated;
select public.asignar_vehiculo(:'emp_a', :'p2', :'c2', null, null, :'maria');
select public.asignar_vehiculo(:'emp_a', :'k1', :'c1');
select public.asignar_vehiculo(:'emp_a', null, :'c1');
select is((select count(*)::int from public.vehiculo_usos where cuadrilla_id = :'c1' and hasta is null), 0, 'Se le puede quitar');
select public.terminar_cuadrilla(:'c2');
select is((select count(*)::int from public.vehiculo_usos where hasta is null), 0, 'Al terminar queda libre');
select is(public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar()) -> 'vehiculos' -> 0 ->> 'lo_tiene', null, 'Y figura libre');
select public.asignar_vehiculo(:'emp_a', :'k1', null, :'luis', privado.hoy_ar() + 1);
select is(jsonb_path_query_first(public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar() + 1), '$.sueltos[*].vehiculo ? (@ != null)') ->> 'nombre', 'Kangoo 1', 'Se deja listo para mañana');
reset role;

-- ---- En vivo
insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, origen, registrada_en) values
  (:'emp_a', :'juan', -34.58, -58.42, 'seguimiento', now()), (:'emp_a', :'maria', -34.60, -58.40, 'seguimiento', now()),
  (:'emp_a', :'luis', -34.60, -58.40, 'seguimiento', now() - interval '2 days');
insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, registrada_en) values (:'emp_a', :'palermo', :'juan', 'llegada', -34.58, -58.42, now());
insert into public.tickets (empresa_id, numero, local_id, titulo) values (:'emp_a', 9001, :'palermo', 'Pierde agua');
select pruebas.como(:'coord');
set local role authenticated;
select is(jsonb_array_length(public.cuadrillas_en_vivo(:'emp_a') -> 'tecnicos'), 4, 'Coordinación ve a todos');
select is(jsonb_path_query_first(public.cuadrillas_en_vivo(:'emp_a'), '$.tecnicos[*].visita ? (@ != null)') ->> 'local_id', :'palermo', 'Con la visita abierta');
select is((public.cuadrillas_en_vivo(:'emp_a') -> 'pedidos' -> 0 ->> 'cantidad')::int, 1, 'Y los pedidos sin técnico');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select is((select string_agg(x ->> 'id', ',' order by x ->> 'id') from jsonb_array_elements(public.cuadrillas_en_vivo(:'emp_a') -> 'tecnicos') x),
          (select string_agg(u, ',' order by u) from unnest(array[:'maria', :'luis']) u), 'El supervisor, solo a los suyos');
select is((select x ->> 'lat' from jsonb_array_elements(public.cuadrillas_en_vivo(:'emp_a') -> 'tecnicos') x where x ->> 'id' = :'luis'), null, 'Una posición de otro día no cuenta');
select throws_ok(format($$ select public.pedir_ubicacion(%L, %L) $$, :'emp_a', :'juan'), '42501', null, 'No le pide la ubicación a uno ajeno');
select is((select count(*)::int from public.ubicaciones_tecnico), 0, 'Ni lee el recorrido directo');
reset role;

-- ---- Aislamiento
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.vehiculos), 0, 'Otra empresa no ve los vehículos');
select is((select count(*)::int from public.vehiculo_usos), 0, 'Ni quién los usa');
select throws_ok(format($$ select public.asignar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'c1'), '42501', null, 'Ni los asigna');
select throws_ok(format($$ select public.cuadrillas_en_vivo(%L) $$, :'emp_a'), '42501', null, 'Ni ve en vivo');
reset role;

select * from finish();
rollback;
