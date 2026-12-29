begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 155: lista de vehículos y cuadrillas en vivo: quién carga, quién ve ubicaciones y aislamiento.
-- Quién lleva cada vehículo (ADR 156) está en 094.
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
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'pedro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'maria', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'luis', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (:'emp_a', :'m_sup', :'maria'), (:'emp_a', :'m_sup', :'luis');

-- ---- La lista
select pruebas.como(:'coord');
set local role authenticated;
insert into public.vehiculos (empresa_id, nombre, patente, modelo) values (:'emp_a', 'Kangoo 1', 'AB123CD', 'Renault Kangoo') returning id as k1 \gset
insert into public.vehiculos (empresa_id, nombre) values (:'emp_a', 'Partner 2') returning id as p2 \gset
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre) values (%L, 'kangoo 1') $$, :'emp_a'), '23505', null, 'No repite el nombre');
select throws_ok(format($$ insert into public.vehiculos (empresa_id, nombre, patente) values (%L, 'Otra', 'AB123CD') $$, :'emp_a'), '23505', null, 'Ni la patente');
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
select throws_ok(format($$ select public.cuadrillas_en_vivo(%L) $$, :'emp_a'), '42501', null, 'Ni ve en vivo');
reset role;

select * from finish();
rollback;
