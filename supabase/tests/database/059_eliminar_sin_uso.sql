begin;
\ir ../helpers/comunes.psql
select plan(11);

-- ADR 105: borrar de verdad lo que nunca se usó; lo usado se da de baja.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec.a@a.test') as tec_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec_a', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Campana') returning id as campana \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Horno') returning id as horno \gset
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, equipo_id, frecuencia, fecha_inicio)
  values (:'emp_a', 'Limpieza', :'palermo', :'campana', 'mensual', privado.hoy_ar() + 2) returning id as plan1 \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'BUR-01', 'Burlete', 'repuesto', 'm') returning id as burlete \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, unidad) values (:'emp_a', 'BUR-02', 'Burlete 2', 'repuesto', 'm') returning id as burlete2 \gset
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol') returning id as panol \gset
insert into public.documentos (empresa_id, nombre, categoria) values (:'emp_a', 'Seguro', 'seguro') returning id as doc \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Borrador', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Limpia?","obligatorio":true,"config":{}}]}]}') returning id as form \gset

select pruebas.como(:'tec_a');
set local role authenticated;
select throws_ok(format($$ select public.eliminar_sin_uso('equipo', %L) $$, :'horno'), '42501', null, 'El técnico no elimina equipos');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.mover_stock(:'emp_a', 'ingreso', :'burlete', :'panol', 10, null, 'Compra');
select throws_ok(format($$ select public.eliminar_sin_uso('equipo', %L) $$, :'campana'), 'P0001',
  'Ya se usó: no se puede eliminar. Dalo de baja.', 'Un equipo con plan no se elimina');
select throws_ok(format($$ select public.eliminar_sin_uso('articulo', %L) $$, :'burlete'), 'P0001', null, 'Un artículo con movimientos no se elimina');
select lives_ok(format($$ select public.eliminar_sin_uso('articulo', %L) $$, :'burlete2'), 'Artículo sin uso: se elimina');
select lives_ok(format($$ select public.eliminar_sin_uso('plan', %L) $$, :'plan1'), 'Plan sin OT: se elimina');
select lives_ok(format($$ select public.eliminar_sin_uso('equipo', %L) $$, :'campana'), 'Sin el plan, el equipo se elimina');
select lives_ok(format($$ select public.eliminar_sin_uso('documento', %L) $$, :'doc'), 'Documento: se elimina');
select lives_ok(format($$ select public.eliminar_sin_uso('formulario', %L) $$, :'form'), 'Formulario en borrador: se elimina');
select throws_ok($$ select public.eliminar_sin_uso('local', gen_random_uuid()) $$, '22023', null, 'Otro tipo: no');
reset role;

select is((select count(*)::int from public.equipos where id in (:'campana', :'horno')), 1, 'Queda solo el Horno');
select has_trigger('public', 'archivos', 'inmutable', 'Los archivos siguen sin borrarse directo');

select * from finish();
rollback;
