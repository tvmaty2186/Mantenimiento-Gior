begin;
\ir ../helpers/comunes.psql
select plan(25);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

-- ---------------------------------------------------------------------------------
-- Administrador de A: locales con ubicación, áreas y equipos
-- ---------------------------------------------------------------------------------
select pruebas.como(:'admin_a');
set local role authenticated;

insert into public.locales (empresa_id, nombre, lat, lng, ubicacion_estado, ubicacion_cargada_por)
  values (:'emp_a', 'Palermo', -34.588, -58.430, 'sin_ubicacion', :'tecnico') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset

select results_eq(
  format($$ select ubicacion_estado::text, ubicacion_origen::text, ubicacion_cargada_por from public.locales where id = %L $$, :'palermo'),
  format($$ values ('validada', 'panel', %L::uuid) $$, :'admin_a'),
  'Ubicación cargada desde el panel por quien puede validar: queda validada y el servidor completa quién la cargó');
select is((select ubicacion_estado::text from public.locales where id = :'belgrano'), 'sin_ubicacion',
  'Local sin coordenadas: estado "sin ubicación"');
select throws_ok(
  format($$ update public.locales set lat = -34.5, version = 1 where id = %L $$, :'belgrano'),
  '23514', null, 'Latitud sin longitud no se permite');
select throws_ok(
  format($$ update public.locales set ubicacion_estado = 'validada', version = 1 where id = %L $$, :'belgrano'),
  '22023', null, 'El estado de la ubicación no se puede forzar desde el cliente');
select throws_ok(
  format($$ update public.locales set radio_m = 5, version = 1 where id = %L $$, :'belgrano'),
  '23514', null, 'El radio de tolerancia tiene un mínimo');

insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Refrigeración') returning id as area_a \gset
select throws_ok(
  format($$ insert into public.areas_gestion (empresa_id, nombre) values (%L, 'refrigeración') $$, :'emp_a'),
  '23505', null, 'No se repite el nombre de un área (sin importar mayúsculas)');

insert into public.equipos (empresa_id, local_id, area_gestion_id, nombre, codigo_qr)
  values (:'emp_a', :'palermo', :'area_a', 'Cámara frigorífica', 'qr-elegido-por-el-cliente')
  returning id as equipo, codigo, codigo_qr \gset
select is(:'codigo'::text, 'EQ-000001', 'El equipo recibe código correlativo por empresa');
select isnt(:'codigo_qr'::text, 'qr-elegido-por-el-cliente', 'El código QR lo genera el servidor (no el cliente)');
select is(length(:'codigo_qr'::text), 32, 'El código QR es aleatorio de 32 caracteres');

select throws_ok(
  format($$ update public.equipos set codigo_qr = 'otro' where id = %L $$, :'equipo'),
  '42501', null, 'El código QR no se puede editar');
select throws_ok(
  format($$ delete from public.equipos where id = %L $$, :'equipo'),
  '42501', null, 'Los equipos no se borran (se dan de baja)');
reset role;

-- Datos de la empresa B
select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_b', 'Local B') returning id as local_b \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_b', 'Gas') returning id as area_b \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_b', :'local_b', 'Horno B');
select is((select codigo from public.equipos where nombre = 'Horno B'), 'EQ-000001',
  'Cada empresa tiene su propia numeración de equipos');
reset role;

-- ---------------------------------------------------------------------------------
-- Aislamiento entre empresas
-- ---------------------------------------------------------------------------------
select pruebas.como(:'admin_a');
set local role authenticated;
select results_eq($$ select nombre from public.equipos $$, array['Cámara frigorífica'],
  'Admin A ve solo los equipos de su empresa');
select is((select count(*)::int from public.areas_gestion where empresa_id = :'emp_b'), 0,
  'Admin A no ve las áreas de la empresa B');
select throws_ok(
  format($$ insert into public.equipos (empresa_id, local_id, nombre) values (%L, %L, 'Intruso') $$, :'emp_a', :'local_b'),
  '23514', null, 'No se puede crear un equipo en un local de otra empresa');
select throws_ok(
  format($$ update public.equipos set area_gestion_id = %L, version = 1 where id = %L $$, :'area_b', :'equipo'),
  '23514', null, 'No se puede asignar un área de otra empresa');

-- Traslado con motivo: queda en el historial (inmutable)
select is(public.trasladar_equipo(:'equipo', :'belgrano', 'Remodelación de Palermo', 1), 2,
  'Trasladar un equipo devuelve la nueva versión');
select results_eq(
  format($$ select local_origen_id, local_destino_id, motivo from public.equipo_traslados where equipo_id = %L $$, :'equipo'),
  format($$ values (%L::uuid, %L::uuid, 'Remodelación de Palermo') $$, :'palermo', :'belgrano'),
  'El traslado queda registrado con origen, destino y motivo');
select throws_ok(
  format($$ update public.equipo_traslados set motivo = 'cambiado' where equipo_id = %L $$, :'equipo'),
  '42501', null, 'El historial de traslados no se puede modificar');

-- Alta de coordinador, encargado (con Palermo) y técnico
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')) returning id as memb_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'memb_enc', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Freidora');
reset role;

-- ---------------------------------------------------------------------------------
-- Alcances por rol
-- ---------------------------------------------------------------------------------
select pruebas.como(:'encargado');
set local role authenticated;
select results_eq($$ select nombre from public.equipos order by nombre $$, array['Freidora'],
  'El encargado ve solo los equipos de su local asignado');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select is_empty(
  format($$ update public.equipos set nombre = 'Cambiado', version = 1 where id = %L returning id $$, :'equipo'),
  'El técnico (sin equipos.editar) no puede modificar equipos');
reset role;

-- El coordinador sin equipos.trasladar: si le dan editar, igual no puede trasladar.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
  values (pruebas.rol(:'emp_a', 'Jefe de área'), 'equipos.editar', 'empresa');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select throws_ok(
  format($$ select public.trasladar_equipo(%L, %L, 'sin permiso', 2) $$, :'equipo', :'palermo'),
  '42501', null, 'Sin equipos.trasladar no se puede cambiar el local de un equipo');
reset role;

-- Ubicación cargada por quien no puede validar: queda provisoria hasta que alguien la valide.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
  values (pruebas.rol(:'emp_a', 'Jefe de área'), 'locales.editar', 'empresa');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
update public.locales set lat = -34.56, lng = -58.45, version = 1 where id = :'belgrano';
select is((select ubicacion_estado::text from public.locales where id = :'belgrano'), 'provisoria',
  'Sin locales.validar_ubicacion, la ubicación cargada queda provisoria');
select throws_ok(
  format($$ update public.locales set ubicacion_estado = 'validada', version = 2 where id = %L $$, :'belgrano'),
  '42501', null, 'Sin permiso no se puede validar una ubicación');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
update public.locales set ubicacion_estado = 'validada', version = 2 where id = :'belgrano';
select results_eq(
  format($$ select ubicacion_estado::text, ubicacion_validada_por from public.locales where id = %L $$, :'belgrano'),
  format($$ values ('validada', %L::uuid) $$, :'admin_a'),
  'El administrador valida la ubicación provisoria y queda registrado quién lo hizo');
reset role;

select * from finish();
rollback;
