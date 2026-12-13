begin;
\ir ../helpers/comunes.psql
select plan(11);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset

-- Plan semanal "desde la realizada" que arranca hoy.
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, anticipacion_dias, desde_realizada)
  values (:'emp_a', 'Service de heladera', :'palermo', 'semanal', privado.hoy_ar(), 3, true)
  returning id as plan, proxima_fecha as prox \gset
select is(:'prox'::date, privado.hoy_ar(), 'La primera fecha es la de inicio');
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Genera la primera OT');
select is(public.generar_ot_preventivas(:'emp_a'), 0, 'Con una OT abierta no genera otra');
select is((select count(*)::int from public.ordenes_trabajo where plan_id = :'plan'), 1, 'Hay una sola OT del plan');
select id as ot1 from public.ordenes_trabajo where plan_id = :'plan' \gset
reset role;

-- Se hizo hace 2 días (finalizada con la hora real): la próxima cae una semana después de eso.
select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'finalizada', finalizada_en = now() - interval '2 days', version = version
 where id = :'ot1';
select set_config('app.cambio_estado_ot', '', true);
select is((select proxima_fecha from public.planes_mantenimiento where id = :'plan'), privado.hoy_ar() + 5,
  'Al finalizar, la próxima cae una semana después del día en que se hizo');
select is((select count(*)::int from public.ordenes_trabajo where plan_id = :'plan' and estado = 'nueva'), 0,
  'Todavía no sale: está fuera de la anticipación de 3 días');

-- Con más anticipación, la siguiente sale ya, programada para esa fecha.
select pruebas.como(:'admin_a');
set local role authenticated;
update public.planes_mantenimiento set anticipacion_dias = 7, version = (select version from public.planes_mantenimiento where id = :'plan')
 where id = :'plan';
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Con anticipación de 7 días sale la siguiente');
select results_eq(
  format($$ select (programada_para at time zone 'America/Argentina/Buenos_Aires')::date from public.ordenes_trabajo
            where plan_id = %L and estado = 'nueva' $$, :'plan'),
  $$ values (privado.hoy_ar() + 5) $$,
  'Programada una semana después de la realizada');
select id as ot2 from public.ordenes_trabajo where plan_id = :'plan' and estado = 'nueva' \gset
reset role;

-- Si se cancela, la siguiente cuenta desde el día programado de la cancelada (y sale sola, por el disparador).
select set_config('app.cambio_estado_ot', 'si', true);
update public.ordenes_trabajo set estado = 'cancelada', version = version where id = :'ot2';
select set_config('app.cambio_estado_ot', '', true);
select is((select proxima_fecha from public.planes_mantenimiento where id = :'plan'), privado.hoy_ar() + 12,
  'Cancelada: la próxima cuenta desde el día programado');
select is((select count(*)::int from public.ordenes_trabajo where plan_id = :'plan' and estado = 'nueva'), 0,
  'No sale fuera de la anticipación');

-- Un plan del modo de siempre no cambia: la próxima sigue el calendario.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, anticipacion_dias)
  values (:'emp_a', 'Limpieza', :'palermo', 'semanal', privado.hoy_ar() + 1, 0)
  returning proxima_fecha as prox2 \gset
select is(:'prox2'::date, privado.hoy_ar() + 1, 'Desde la programada, igual que antes');
reset role;

select * from finish();
rollback;
