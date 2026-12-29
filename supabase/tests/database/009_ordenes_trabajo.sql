begin;
\ir ../helpers/comunes.psql
select plan(29);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

-- Estructura de la empresa A
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Freidora') returning id as freidora \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'belgrano', 'Horno') returning id as horno \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Control', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Anda?","obligatorio":true,"config":{}}]}]}')
  returning id as form \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Borrador', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[]}]}')
  returning id as form_borrador \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

-- ---------------------------------------------------------------------------------
-- Crear y asignar (coordinador)
-- ---------------------------------------------------------------------------------
select pruebas.como(:'coord');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora no calienta', null, 'alta', null, null, null,
  array[:'freidora']::uuid[], array[:'form']::uuid[]) as ot \gset

select results_eq(
  format($$ select numero, estado::text, origen::text from public.ordenes_trabajo where id = %L $$, :'ot'),
  $$ values (1::bigint, 'nueva', 'manual') $$,
  'La OT nace nueva, manual y con número correlativo');
select is((select count(*)::int from public.ot_historial where ot_id = :'ot'), 1, 'El alta queda en el historial');
select is((select v.numero from public.ot_formularios f join public.formulario_versiones v on v.id = f.formulario_version_id where f.ot_id = :'ot'),
  1, 'El formulario queda fijado en su versión publicada');

select throws_ok(
  format($$ select public.crear_orden_trabajo(%L, %L, 'X', null, 'media', null, null, null, array[%L]::uuid[], null) $$,
    :'emp_a', :'palermo', :'horno'),
  '23514', null, 'No se puede incluir un equipo de otro local');
select throws_ok(
  format($$ select public.crear_orden_trabajo(%L, %L, 'X', null, 'media', null, null, null, null, array[%L]::uuid[]) $$,
    :'emp_a', :'palermo', :'form_borrador'),
  '23514', null, 'Solo se pueden usar formularios publicados');
select throws_ok(
  format($$ insert into public.ordenes_trabajo (empresa_id, local_id, titulo, estado) values (%L, %L, 'X', 'validada') $$, :'emp_a', :'palermo'),
  '42501', null, 'El estado no se puede elegir al crear');
select throws_ok(
  format($$ update public.ordenes_trabajo set estado = 'validada', version = 1 where id = %L $$, :'ot'),
  '42501', null, 'El estado no se cambia con un UPDATE directo');

select throws_ok(
  format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 1) $$, :'ot', :'coord'),
  '23514', null, 'Solo se asignan personas que pueden ejecutar órdenes');
select is(public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1), 2, 'Asignar devuelve la nueva versión');
select results_eq(
  format($$ select estado::text, (select principal from public.ot_tecnicos where ot_id = %L) from public.ordenes_trabajo where id = %L $$, :'ot', :'ot'),
  $$ values ('asignada', true) $$,
  'Con técnico pasa a asignada y el primero queda como principal');
select throws_ok(
  format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 1) $$, :'ot', :'tecnico2'),
  '40001', null, 'Asignar con una versión vieja da conflicto');

-- Una segunda OT sin asignar al técnico
select public.crear_orden_trabajo(:'emp_a', :'belgrano', 'Horno con pérdida', null, 'media', null, null, null, null, null) as ot2 \gset
reset role;

-- ---------------------------------------------------------------------------------
-- Técnico: ve solo lo suyo y la ejecuta
-- ---------------------------------------------------------------------------------
select pruebas.como(:'tecnico');
set local role authenticated;
select results_eq($$ select titulo from public.ordenes_trabajo $$, array['Freidora no calienta'],
  'El técnico ve solo las OTs que tiene asignadas');
select is(public.cambiar_estado_ot(:'ot', 'en_curso', null, 2), 3, 'El técnico asignado inicia la OT');
select throws_ok(
  format($$ select public.cambiar_estado_ot(%L, 'pausada', '', 3) $$, :'ot'),
  '22023', null, 'Pausar exige motivo');
select is(public.cambiar_estado_ot(:'ot', 'pausada', 'Falta repuesto', 3), 4, 'Pausa con motivo');
select is(public.cambiar_estado_ot(:'ot', 'en_curso', null, 4), 5, 'Reanuda');
-- Desde ADR 019 la OT no se finaliza con formularios sin enviar (se prueba en 013).
select public.guardar_respuesta_formulario((select id from public.ot_formularios where ot_id = :'ot'),
  '{"c1": true}', false, '{}', true) as v_respuesta \gset
select is(public.cambiar_estado_ot(:'ot', 'finalizada', null, 5), 6, 'Finaliza');
select throws_ok(
  format($$ select public.cambiar_estado_ot(%L, 'validada', null, 6) $$, :'ot'),
  '42501', null, 'El técnico no puede validar su propia OT');
select throws_ok(
  format($$ insert into public.ot_comentarios (empresa_id, ot_id, texto, interno) values (%L, %L, 'nota', true) $$, :'emp_a', :'ot'),
  '42501', null, 'El técnico no puede escribir comentarios internos');
insert into public.ot_comentarios (empresa_id, ot_id, texto) values (:'emp_a', :'ot', 'Cambié el termostato');
select is_empty(
  format($$ delete from public.ot_equipos where ot_id = %L returning id $$, :'ot'),
  'El técnico no puede quitar equipos de la OT');
reset role;

-- ---------------------------------------------------------------------------------
-- Validación, historial y reglas finales
-- ---------------------------------------------------------------------------------
select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(
  format($$ select public.cambiar_estado_ot(%L, 'en_curso', null, 1) $$, :'ot2'),
  '22023', null, 'No se puede iniciar una OT sin asignar');
reset role;

select pruebas.como(:'coord');
set local role authenticated;
insert into public.ot_comentarios (empresa_id, ot_id, texto, interno) values (:'emp_a', :'ot', 'Revisar costo del termostato', true);
select throws_ok(
  format($$ delete from public.ot_equipos where ot_id = %L $$, :'ot'),
  '22023', null, 'No se quitan equipos de una OT ya empezada');
select is(public.cambiar_estado_ot(:'ot', 'validada', null, 6), 7, 'El coordinador valida la OT finalizada');
select bag_eq(
  format($$ select estado_nuevo::text from public.ot_historial where ot_id = %L $$, :'ot'),
  $$ values ('nueva'), ('asignada'), ('en_curso'), ('pausada'), ('en_curso'), ('finalizada'), ('validada') $$,
  'El historial guarda cada paso');
select throws_ok(
  format($$ update public.ot_historial set motivo = 'otro' where ot_id = %L $$, :'ot'),
  '42501', null, 'El historial no se puede modificar');
select throws_ok(
  format($$ update public.ordenes_trabajo set titulo = 'Otro', version = 7 where id = %L $$, :'ot'),
  '22023', null, 'Una OT validada ya no se edita');
select throws_ok(
  format($$ select public.cambiar_estado_ot(%L, 'cancelada', null, 1) $$, :'ot2'),
  '22023', null, 'Cancelar exige motivo');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select results_eq(format($$ select texto from public.ot_comentarios where ot_id = %L $$, :'ot'), array['Cambié el termostato'],
  'El técnico no ve los comentarios internos');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.ordenes_trabajo) + (select count(*)::int from public.ot_historial)
          + (select count(*)::int from public.ot_comentarios), 0,
  'La empresa B no ve OTs, historial ni comentarios de la A');
reset role;

select * from finish();
rollback;
