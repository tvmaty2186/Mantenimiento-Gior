begin;
\ir ../helpers/comunes.psql
select plan(21);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

\set def_vacia '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"General","campos":[]}]}'
\set def_una '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"General","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Funciona?","obligatorio":true,"config":{}}]}]}'
\set def_dos '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"General","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Funciona?","obligatorio":true,"config":{}},{"id":"c2","tipo":"texto_largo","etiqueta":"Observaciones","config":{}}]}]}'

-- ---------------------------------------------------------------------------------
-- Administrador de A: crear, editar y publicar
-- ---------------------------------------------------------------------------------
select pruebas.como(:'admin_a');
set local role authenticated;

insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Refrigeración') returning id as area_a \gset
insert into public.formularios (empresa_id, nombre, area_gestion_id, borrador)
  values (:'emp_a', 'Control de cámara', :'area_a', :'def_vacia') returning id as form \gset

select results_eq(
  format($$ select estado::text, version_publicada, cambios_sin_publicar from public.formularios where id = %L $$, :'form'),
  $$ values ('borrador', null::integer, true) $$,
  'Un formulario nuevo queda en borrador, sin versión publicada');

select throws_ok(
  format($$ insert into public.formularios (empresa_id, nombre, borrador) values (%L, 'Roto', '{"secciones":"x"}') $$, :'emp_a'),
  '23514', null, 'No se guarda una definición con estructura inválida');
select throws_ok(
  format($$ insert into public.formularios (empresa_id, nombre, borrador) values (%L, 'Roto', '{"secciones":[{"id":"s","titulo":"T","campos":[{"id":"c","tipo":"inventado","etiqueta":"X","config":{}}]}]}') $$, :'emp_a'),
  '23514', null, 'No se guarda un tipo de campo desconocido');
select lives_ok(
  format($$ insert into public.formularios (empresa_id, nombre, borrador) values (%L, 'Limpieza', '{"secciones":[{"id":"s","titulo":"T","campos":[{"id":"c","tipo":"tareas_hechas","etiqueta":"Tareas","config":{"items":[{"id":"o1","texto":"Limpiar filtros"}]}}]}]}') $$, :'emp_a'),
  'Se guarda un formulario con tareas para tildar (ADR 170)');
select throws_ok(
  format($$ insert into public.formularios (empresa_id, nombre, estado, borrador) values (%L, 'Forzado', 'publicado', %L) $$, :'emp_a', :'def_una'),
  '42501', null, 'El estado no se puede elegir al crear');

select throws_ok(
  format($$ select public.publicar_formulario(%L, 1) $$, :'form'),
  '22023', null, 'No se publica un formulario sin preguntas');

update public.formularios set borrador = :'def_una', version = 1 where id = :'form';
select is(public.publicar_formulario(:'form', 2), 1, 'La primera publicación es la versión 1');
select results_eq(
  format($$ select estado::text, version_publicada, cambios_sin_publicar, version from public.formularios where id = %L $$, :'form'),
  $$ values ('publicado', 1, false, 3) $$,
  'Publicado: queda sin cambios pendientes y aumenta la versión del registro');
select throws_ok(
  format($$ select public.publicar_formulario(%L, 3) $$, :'form'),
  '22023', null, 'Sin cambios no se vuelve a publicar');

update public.formularios set borrador = :'def_dos', version = 3 where id = :'form';
select is((select cambios_sin_publicar from public.formularios where id = :'form'), true,
  'Editar el borrador marca cambios sin publicar');
select throws_ok(
  format($$ select public.publicar_formulario(%L, 1) $$, :'form'),
  '40001', null, 'Publicar con una versión vieja da conflicto');
select is(public.publicar_formulario(:'form', 4), 2, 'La segunda publicación es la versión 2');
select results_eq(
  format($$ select numero, jsonb_array_length(definicion -> 'secciones' -> 0 -> 'campos') from public.formulario_versiones where formulario_id = %L order by numero $$, :'form'),
  $$ values (1, 1), (2, 2) $$,
  'Cada versión publicada conserva su propia definición');
select throws_ok(
  format($$ update public.formulario_versiones set definicion = %L where formulario_id = %L $$, :'def_vacia', :'form'),
  '42501', null, 'Las versiones publicadas no se pueden modificar');
select throws_ok(
  format($$ delete from public.formularios where id = %L $$, :'form'),
  '42501', null, 'Los formularios no se borran (se archivan)');

select lives_ok(format($$ select public.archivar_formulario(%L, 5, true) $$, :'form'), 'Se puede archivar');
select is((select estado::text from public.formularios where id = :'form'), 'archivado', 'Queda archivado');
reset role;

-- ---------------------------------------------------------------------------------
-- Aislamiento y permisos
-- ---------------------------------------------------------------------------------
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.formularios), 0, 'Admin B no ve formularios de la empresa A');
select is((select count(*)::int from public.formulario_versiones), 0, 'Admin B no ve versiones de la empresa A');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select is_empty(
  format($$ update public.formularios set nombre = 'Cambiado', version = 6 where id = %L returning id $$, :'form'),
  'Sin formularios.editar no se puede modificar un formulario');
select throws_ok(
  format($$ select public.archivar_formulario(%L, 6, false) $$, :'form'),
  '42501', null, 'Sin formularios.publicar no se puede archivar ni publicar');
reset role;

select * from finish();
rollback;
