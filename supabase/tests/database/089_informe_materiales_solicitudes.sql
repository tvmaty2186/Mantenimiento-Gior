begin;
\ir ../helpers/comunes.psql
select plan(7);

-- ADR 150: el informe diario muestra los materiales usados (OT y tareas propias) y las solicitudes del día.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select privado.hoy_ar() as hoy \gset

-- Una solicitud del técnico hoy.
insert into public.solicitudes (empresa_id, numero, categoria, solicitante_id, para_usuario_id, local_id, motivo)
  values (:'emp_a', 7, 'insumo', :'tec', :'tec', :'palermo', 'Para el taller') returning id as sol \gset
insert into public.solicitud_items (empresa_id, solicitud_id, descripcion, unidad, cantidad, orden)
  values (:'emp_a', :'sol', 'Cinta aisladora', 'u', 6, 0), (:'emp_a', :'sol', 'Cable', 'm', 2.5, 1);

select pruebas.como(:'tec');
set local role authenticated;
select throws_ok(
  format($$ insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion, materiales)
            values (%L, %L, 'Taller', 'Ordené', '[{"descripcion":"Precinto","unidad":"u","cantidad":0}]') $$, :'emp_a', :'hoy'),
  '23514', null, 'Una cantidad en cero no se guarda');
insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion, materiales)
  values (:'emp_a', :'hoy', 'Taller', 'Arreglé la amoladora', '[{"descripcion":"Carbones","unidad":"u","cantidad":2}]');
select public.informe_diario(:'emp_a', :'tec', :'hoy') as inf \gset
select is((:'inf'::jsonb -> 'tareas' -> 0 -> 'materiales' -> 0 ->> 'descripcion'), 'Carbones', 'La tarea trae sus materiales');
select is(jsonb_array_length(:'inf'::jsonb -> 'materiales'), 1, 'Los materiales del día suman los de las tareas');
select is((:'inf'::jsonb -> 'materiales' -> 0 ->> 'tarea'), 'Arreglé la amoladora', 'Con la tarea de donde salieron');
select is((:'inf'::jsonb -> 'materiales' -> 0 ->> 'local'), 'Taller', 'Y dónde');
select is((:'inf'::jsonb -> 'solicitudes' -> 0 ->> 'numero'), '7', 'Las solicitudes del día');
select is((:'inf'::jsonb -> 'solicitudes' -> 0 ->> 'detalle'), '6 u Cinta aisladora, 2,5 m Cable', 'Con lo que se pidió');
reset role;

select * from finish();
rollback;
