begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 154: cuadrillas de técnicos. Quién las arma, confirmar, salir, cambiar, tareas compartidas y aislamiento.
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
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'pedro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'maria', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'luis', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (:'emp_a', :'m_sup', :'maria'), (:'emp_a', :'m_sup', :'luis');

-- ---- El técnico arma la suya y el compañero confirma
select pruebas.como(:'juan');
set local role authenticated;
select is((public.mi_cuadrilla(:'emp_a') ->> 'puede')::boolean, true, 'El técnico puede armar');
select is(jsonb_array_length(public.mi_cuadrilla(:'emp_a') -> 'companeros'), 3, 'Compañeros: los otros técnicos, sin él ni el supervisor');
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L]::uuid[], privado.hoy_ar() + 1) $$, :'emp_a', :'pedro'), '22023', 'Desde la app se arma la cuadrilla de hoy.', 'Para mañana, solo desde el panel');
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L]::uuid[]) $$, :'emp_a', :'juan'), '22023', 'Elegí con quién va.', 'No arma solo');
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L]::uuid[]) $$, :'emp_a', :'enc'), '22023', null, 'Un encargado no va en cuadrilla');
select public.armar_cuadrilla(:'emp_a', array[:'pedro']::uuid[]) as c1 \gset
insert into public.tareas_diarias (empresa_id, fecha, local_id, descripcion) values (:'emp_a', privado.hoy_ar(), :'palermo', 'Antes de confirmar');
select is((select count(*)::int from public.tarea_participantes), 0, 'Sin confirmar no se comparte nada');
select throws_ok(format($$ insert into public.cuadrillas (empresa_id, fecha, numero) values (%L, privado.hoy_ar(), 9) $$, :'emp_a'), '42501', null, 'Nadie escribe directo');
select throws_ok(format($$ select public.cuadrillas_del_dia(%L, privado.hoy_ar()) $$, :'emp_a'), '42501', null, 'El técnico no ve la pantalla del panel');
reset role;
select id as i_juan from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and usuario_id = :'juan' \gset
select id as i_pedro from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and usuario_id = :'pedro' \gset
select is((select count(*)::int from public.notificaciones where usuario_id = :'pedro' and tipo = 'cuadrilla.invitacion'), 1, 'Le llega el aviso al compañero');

select pruebas.como(:'juan');
set local role authenticated;
select throws_ok(format($$ select public.responder_cuadrilla(%L, true) $$, :'i_pedro'), '42501', null, 'No confirma por el otro');
select throws_ok(format($$ select public.responder_cuadrilla(%L, true) $$, :'i_juan'), '42501', null, 'Ni se confirma solo');
reset role;
select pruebas.como(:'luis');
set local role authenticated;
select throws_ok(format($$ select public.responder_cuadrilla(%L, true) $$, :'i_pedro'), '42501', null, 'Un tercero tampoco');
select throws_ok(format($$ select public.salir_de_cuadrilla(%L) $$, :'i_juan'), '42501', null, 'Un técnico no saca a otro');
select throws_ok(format($$ select public.sumar_a_cuadrilla(%L, array[%L]::uuid[]) $$, :'c1', :'luis'), '42501', null, 'Ni se suma sin permiso');
reset role;
select pruebas.como(:'pedro');
set local role authenticated;
select public.responder_cuadrilla(:'i_pedro', true);
reset role;
select is((select string_agg(estado, ',') from public.cuadrilla_integrantes where cuadrilla_id = :'c1'), 'confirmado,confirmado', 'Con la respuesta quedan los dos');

-- ---- Una tarea, dos informes
select pruebas.como(:'juan');
set local role authenticated;
insert into public.tareas_diarias (empresa_id, fecha, local_id, descripcion, materiales)
  values (:'emp_a', privado.hoy_ar(), :'palermo', 'Cambiamos el burlete', '[{"descripcion":"Burlete","unidad":"m","cantidad":2}]') returning id as tarea \gset
reset role;
select pruebas.como(:'pedro');
set local role authenticated;
select is(jsonb_path_query_array(public.informe_diario(:'emp_a', :'pedro', privado.hoy_ar()), '$.tareas[*].descripcion'), '["Cambiamos el burlete"]'::jsonb, 'La tarea está en el informe del compañero, y la anterior no');
select is(jsonb_array_length(public.informe_diario(:'emp_a', :'pedro', privado.hoy_ar()) -> 'materiales'), 0, 'Los materiales cuentan una sola vez');
select isnt(public.informe_diario(:'emp_a', :'pedro', privado.hoy_ar()) #>> '{tareas,0,cargada_por}', null, 'Dice quién la cargó');
select is(jsonb_array_length(public.informe_diario(:'emp_a', :'pedro', privado.hoy_ar()) #> '{cuadrillas,0,con}'), 1, 'Y con quién estuvo');
select is((public.informe_diario_dias(:'emp_a', :'pedro', privado.hoy_ar(), privado.hoy_ar()) -> 0 ->> 'tareas')::int, 1, 'El día la cuenta');
update public.tareas_diarias set descripcion = 'Cambiamos el burlete y la bisagra', version = 1 where id = :'tarea';
select is((select descripcion from public.tareas_diarias where id = :'tarea'), 'Cambiamos el burlete y la bisagra', 'El compañero la corrige');
delete from public.tareas_diarias where id = :'tarea';
select is((select count(*)::int from public.tareas_diarias where id = :'tarea'), 1, 'Pero no la borra');
reset role;
select is((select usuario_id::text from public.tareas_diarias where id = :'tarea'), :'juan', 'Sigue siendo de quien la cargó');
select pruebas.como(:'maria');
set local role authenticated;
select is((select count(*)::int from public.tareas_diarias), 0, 'Quien no está en la cuadrilla no la ve');
select is((select count(*)::int from public.cuadrillas), 0, 'Ni ve la cuadrilla ajena');
reset role;

-- ---- Sumarse a una que ya está (toda la prueba corre en el mismo instante: la tarea se corre un minuto atrás)
set local session_replication_role = replica;
update public.tareas_diarias set creado_en = now() - interval '1 minute' where id = :'tarea';
set local session_replication_role = origin;
select pruebas.como(:'maria');
set local role authenticated;
select is(public.armar_cuadrilla(:'emp_a', array[:'juan']::uuid[])::text, :'c1', 'Elegir a uno que ya está en cuadrilla es pedir sumarse');
reset role;
select id as i_maria from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and usuario_id = :'maria' \gset
select pruebas.como(:'pedro');
set local role authenticated;
select public.responder_cuadrilla(:'i_maria', true);
select public.salir_de_tarea(:'tarea');
select is(jsonb_array_length(public.informe_diario(:'emp_a', :'pedro', privado.hoy_ar()) -> 'tareas'), 0, 'No estuve en esta tarea: sale de su informe');
reset role;
select is((select count(*)::int from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and estado = 'confirmado' and hasta is null), 3, 'Pueden ser tres');

-- ---- Salir
select pruebas.como(:'maria');
set local role authenticated;
select public.salir_de_cuadrilla(:'i_maria');
insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion) values (:'emp_a', privado.hoy_ar(), 'Taller', 'Sola');
reset role;
select is((select count(*)::int from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and hasta is null), 2, 'Los demás siguen');
select is((select cuadrilla_id from public.tareas_diarias where descripcion = 'Sola'), null, 'Lo que carga después es solo suyo');
select is((select count(*)::int from public.notificaciones where usuario_id = :'coord' and tipo = 'cuadrilla.gestion'), 1, 'El coordinador se entera');
select is((select count(*)::int from public.notificaciones where usuario_id = :'sup' and tipo = 'cuadrilla.gestion'), 1, 'Y el supervisor que la tiene a cargo');

-- ---- El panel: coordinador y supervisor
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L,%L]::uuid[]) $$, :'emp_a', :'maria', :'pedro'), '42501', 'Solo podés armar cuadrillas con tus técnicos a cargo.', 'El supervisor, solo con los suyos');
select throws_ok(format($$ select public.terminar_cuadrilla(%L) $$, :'c1'), '42501', null, 'No termina una con técnicos de otro');
select public.armar_cuadrilla(:'emp_a', array[:'maria', :'luis']::uuid[], privado.hoy_ar() + 1) as c2 \gset
select is(jsonb_array_length(public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar() + 1) -> 'cuadrillas'), 1, 'Deja armada la de mañana');
select is(jsonb_array_length(public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar()) -> 'sueltos'), 2, 'Sin cuadrilla: solo ve a los suyos');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select is(jsonb_array_length(public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar()) -> 'cuadrillas'), 1, 'El coordinador ve las de hoy');
select public.armar_cuadrilla(:'emp_a', array[:'pedro', :'luis']::uuid[]) as c3 \gset
reset role;
select isnt((select terminada_en from public.cuadrillas where id = :'c1'), null, 'Al mover a Pedro, Juan queda solo y la cuadrilla termina');
select is((select count(*)::int from public.tarea_participantes p join public.tareas_diarias t on t.id = p.tarea_id where t.id = :'tarea'), 0, 'La tarea guarda a los que quedaron');
select pruebas.como(:'coord');
set local role authenticated;
select public.sumar_a_cuadrilla(:'c3', array[:'juan']::uuid[]);
reset role;
select is((select count(*)::int from public.cuadrilla_integrantes where cuadrilla_id = :'c3' and hasta is null), 3, 'Suma a otro');

-- Confirma después: comparte lo cargado desde que lo sumaron (los avisos de la misma prueba tienen la misma hora).
select id as l3 from public.cuadrilla_integrantes where cuadrilla_id = :'c3' and usuario_id = :'luis' \gset
select id as p3 from public.cuadrilla_integrantes where cuadrilla_id = :'c3' and usuario_id = :'pedro' \gset
select pruebas.como(:'luis');
set local role authenticated;
select public.responder_cuadrilla(:'l3', true);
insert into public.tareas_diarias (empresa_id, fecha, lugar, descripcion) values (:'emp_a', privado.hoy_ar(), 'Taller', 'De Luis') returning id as de_luis \gset
reset role;
set local session_replication_role = replica;
update public.tareas_diarias set creado_en = clock_timestamp() where id = :'de_luis';
set local session_replication_role = origin;
select pruebas.como(:'pedro');
set local role authenticated;
select public.responder_cuadrilla(:'p3', true);
select is((select count(*)::int from public.tareas_diarias where id = :'de_luis'), 1, 'Al confirmar más tarde recibe lo que cargó el compañero');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select public.terminar_cuadrilla(:'c3');
reset role;
select is((select count(*)::int from public.cuadrilla_integrantes where cuadrilla_id = :'c3' and hasta is null), 0, 'Terminar saca a todos');

-- ---- Rechazar y avisos cruzados
select pruebas.como(:'juan');
set local role authenticated;
select public.armar_cuadrilla(:'emp_a', array[:'luis']::uuid[]) as c4 \gset
reset role;
select pruebas.como(:'luis');
set local role authenticated;
select is(public.armar_cuadrilla(:'emp_a', array[:'juan']::uuid[])::text, :'c4', 'Si los dos se eligen, es la misma cuadrilla');
reset role;
select is((select count(*)::int from public.cuadrilla_integrantes where cuadrilla_id = :'c4' and estado = 'confirmado' and hasta is null), 2, 'Y queda confirmada');
select pruebas.como(:'pedro');
set local role authenticated;
select public.armar_cuadrilla(:'emp_a', array[:'maria']::uuid[]) as c5 \gset
reset role;
select id as m5 from public.cuadrilla_integrantes where cuadrilla_id = :'c5' and usuario_id = :'maria' \gset
select pruebas.como(:'maria');
set local role authenticated;
select public.responder_cuadrilla(:'m5', false);
reset role;
select isnt((select terminada_en from public.cuadrillas where id = :'c5'), null, 'Si dice que no, no queda armada');

-- ---- Afuera: encargado de local y otra empresa
select pruebas.como(:'enc');
set local role authenticated;
select is((public.mi_cuadrilla(:'emp_a') ->> 'puede')::boolean, false, 'El encargado de local no arma');
select is((select count(*)::int from public.cuadrillas) + (select count(*)::int from public.cuadrilla_integrantes) + (select count(*)::int from public.tarea_participantes), 0, 'Ni ve nada');
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L,%L]::uuid[]) $$, :'emp_a', :'juan', :'pedro'), '42501', null, 'Ni puede armar');
select throws_ok(format($$ select public.cuadrillas_del_dia(%L, privado.hoy_ar()) $$, :'emp_a'), '42501', null, 'Ni abrir la pantalla');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.cuadrillas) + (select count(*)::int from public.cuadrilla_integrantes) + (select count(*)::int from public.tarea_participantes), 0, 'Otra empresa no ve nada');
select throws_ok(format($$ select public.terminar_cuadrilla(%L) $$, :'c4'), '42501', null, 'Ni la toca');
select throws_ok(format($$ select public.armar_cuadrilla(%L, array[%L,%L]::uuid[]) $$, :'emp_b', :'juan', :'pedro'), '22023', null, 'Ni arma con técnicos ajenos');
reset role;

select * from finish();
rollback;
