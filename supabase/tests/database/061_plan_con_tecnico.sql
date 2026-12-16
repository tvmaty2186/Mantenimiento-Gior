begin;
\ir ../helpers/comunes.psql
select plan(6);

-- ADR 108: el plan tiene técnico y sus OT salen asignadas.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec.a@a.test') as tec_a \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec_a', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset

select throws_ok(
  format($$ insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, tecnico_id)
            values (%L, 'Con admin', %L, 'semanal', privado.hoy_ar(), %L) $$, :'emp_a', :'palermo', :'admin_a'),
  '23514', 'La persona elegida no es técnico de esta empresa.', 'El técnico del plan tiene que ser técnico');

insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, anticipacion_dias, tecnico_id)
  values (:'emp_a', 'Service de heladera', :'palermo', 'semanal', privado.hoy_ar(), 0, :'tec_a')
  returning id as plan \gset
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Genera la OT');
select id as ot from public.ordenes_trabajo where plan_id = :'plan' \gset
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'asignada', 'La OT sale asignada');
select is((select usuario_id from public.ot_tecnicos where ot_id = :'ot' and principal), :'tec_a'::uuid,
  'El técnico del plan queda como principal');

-- Sin técnico, como antes.
insert into public.planes_mantenimiento (empresa_id, titulo, local_id, frecuencia, fecha_inicio, anticipacion_dias)
  values (:'emp_a', 'Limpieza de filtros', :'palermo', 'semanal', privado.hoy_ar(), 0)
  returning id as plan2 \gset
select is(public.generar_ot_preventivas(:'emp_a'), 1, 'Genera la otra OT');
select is((select estado::text from public.ordenes_trabajo where plan_id = :'plan2'), 'nueva', 'Sin técnico sale sin asignar');
reset role;

select * from finish();
rollback;
