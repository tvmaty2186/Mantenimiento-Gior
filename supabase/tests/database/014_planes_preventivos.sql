begin;
\ir ../helpers/comunes.psql
select plan(19);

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

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'palermo', 'Campana') returning id as campana \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'belgrano', 'Horno') returning id as horno \gset
insert into public.formularios (empresa_id, nombre, borrador)
  values (:'emp_a', 'Limpieza', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Limpia?","obligatorio":true,"config":{}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

-- Fechas de la regla.
select is(privado.fecha_plan('2027-01-31', 'mensual', 1, 1), '2027-02-28'::date, 'Mensual desde el 31: febrero cae el 28');
select is(privado.fecha_plan('2027-01-31', 'mensual', 1, 2), '2027-03-31'::date, 'Y marzo vuelve al 31 (sin corrimiento)');
select is(privado.fecha_plan('2027-01-01', 'semanal', 2, 3), '2027-02-12'::date, 'Cada 2 semanas');
select is(privado.fecha_plan('2027-01-15', 'trimestral', 1, 1), '2027-04-15'::date, 'Trimestral');

-- El coordinador crea planes.
select pruebas.como(:'coord');
set local role authenticated;
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, equipo_id, formulario_id, frecuencia, fecha_inicio, anticipacion_dias)
  values (:'emp_a', 'Limpieza de campana', :'palermo', :'campana', :'form', 'semanal', privado.hoy_ar() + 2, 7)
  returning id as plan1, proxima_fecha as prox1 \gset
select is(:'prox1'::date, privado.hoy_ar() + 2, 'La próxima fecha es la de inicio');
select throws_ok(
  format($$ insert into public.planes_mantenimiento (empresa_id, titulo, local_id, equipo_id, frecuencia, fecha_inicio)
            values (%L, 'X', %L, %L, 'mensual', current_date) $$, :'emp_a', :'palermo', :'horno'),
  '23514', 'El equipo no está en el local del plan.', 'El equipo tiene que estar en el local');
select throws_ok(
  format($$ update public.planes_mantenimiento set generadas = 5, version = 1 where id = %L $$, :'plan1'),
  '42501', null, 'Lo generado no se cambia a mano');

-- Generar: dentro de 7 días cae una sola semana.
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Genera la OT que cae dentro de la anticipación');
select results_eq(
  format($$ select tipo::text, origen::text, estado::text, (programada_para at time zone 'America/Argentina/Buenos_Aires')::date
           from public.ordenes_trabajo where plan_id = %L $$, :'plan1'),
  $$ values ('preventiva', 'plan', 'nueva', privado.hoy_ar() + 2) $$,
  'La OT es preventiva, nueva y programada para la fecha del plan');
select is((select count(*)::int from public.ot_equipos e join public.ordenes_trabajo o on o.id = e.ot_id where o.plan_id = :'plan1'),
  1, 'Lleva el equipo del plan');
select is((select count(*)::int from public.ot_formularios f join public.ordenes_trabajo o on o.id = f.ot_id where o.plan_id = :'plan1'),
  1, 'Y su formulario publicado');
select is((select proxima_fecha from public.planes_mantenimiento where id = :'plan1'), privado.hoy_ar() + 9,
  'La próxima fecha avanza una semana');
select is(public.generar_ot_preventivas(:'emp_a'), 0, 'Generar de nuevo no duplica');

-- Un plan con inicio en el pasado no crea OT viejas: arranca desde hoy.
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, anticipacion_dias)
  values (:'emp_a', 'Control diario', :'belgrano', 'diaria', privado.hoy_ar() - 30, 0)
  returning id as plan2 \gset
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Del plan atrasado solo sale la de hoy');
update public.planes_mantenimiento set activo = false, version = (select version from public.planes_mantenimiento where id = :'plan2')
 where id = :'plan2';
reset role;
select is(privado.generar_ot_preventivas_todas(), 0, 'La tarea diaria no repite ni usa planes inactivos');

-- El técnico no ve ni genera planes.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.planes_mantenimiento), 0, 'El técnico no ve los planes');
select throws_ok(format($$ select public.generar_ot_preventivas(%L) $$, :'emp_a'), '42501', null, 'Ni genera OT preventivas');
select throws_ok(
  format($$ insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio)
            values (%L, 'X', %L, 'mensual', current_date) $$, :'emp_a', :'palermo'),
  '42501', null, 'Ni crea planes');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.planes_mantenimiento), 0, 'La empresa B no ve planes de la A');
reset role;

select * from finish();
rollback;
