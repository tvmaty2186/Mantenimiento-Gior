begin;
\ir ../helpers/comunes.psql
select plan(9);

-- ADR 158: horas de trabajo sin las pausas y menos avisos repetidos para el local.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');

-- Una OT ya cerrada: 30 minutos, pausa de casi tres días, 15 minutos más; y otra que sigue en curso.
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado, creado_en, iniciada_en, finalizada_en)
values (:'emp_a', 901, :'palermo', 'Horno', 'validada', now() - interval '5 days', now() - interval '4 days', now() - interval '1 day')
returning id as ot \gset
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado, creado_en, iniciada_en)
values (:'emp_a', 902, :'palermo', 'Freidora', 'en_curso', now() - interval '5 days', now() - interval '4 days')
returning id as abierta \gset
insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo, creado_en, hora_dispositivo) values
  (:'emp_a', :'ot', null, 'nueva', now() - interval '4 days', null),
  -- Mismo instante que el alta, como una recorrida.
  (:'emp_a', :'ot', 'nueva', 'en_curso', now() - interval '4 days', null),
  (:'emp_a', :'ot', 'en_curso', 'pausada', now() - interval '4 days' + interval '30 minutes', null),
  -- Sin señal: vale la hora del celular, no la de llegada.
  (:'emp_a', :'ot', 'pausada', 'en_curso', now() - interval '1 day' + interval '2 hours', now() - interval '1 day' - interval '15 minutes'),
  (:'emp_a', :'ot', 'en_curso', 'finalizada', now() - interval '1 day' + interval '2 hours 1 second', now() - interval '1 day'),
  (:'emp_a', :'ot', 'finalizada', 'validada', now(), null),
  (:'emp_a', :'abierta', null, 'nueva', now() - interval '5 days', null),
  (:'emp_a', :'abierta', 'nueva', 'en_curso', now() - interval '4 days', null);
set local session_replication_role = origin;

select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.trabajo_de_ordenes(:'emp_a', now() - interval '10 days', now()), jsonb_build_object(:'ot', 45),
  'Suma solo lo que estuvo en curso, y solo de las OT terminadas');
select is(public.trabajo_de_ordenes(:'emp_a', now() - interval '2 days', now()), '{}'::jsonb, 'Solo las creadas en el período');
reset role;
select pruebas.como(:'tec');
set local role authenticated;
select is(public.trabajo_de_ordenes(:'emp_a', now() - interval '10 days', now()), '{}'::jsonb, 'El técnico no ve el tiempo de una OT ajena');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is(public.trabajo_de_ordenes(:'emp_a', now() - interval '10 days', now()), '{}'::jsonb, 'Otra empresa no ve nada');
reset role;
select ok(not has_function_privilege('anon', 'public.trabajo_de_ordenes(uuid, timestamptz, timestamptz)', 'execute'), 'Sin sesión no se puede llamar');

-- Avisos del local por una reparación con pausa y devolución.
select pruebas.como(:'enc');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'No enfría') returning id as tk, version as tv \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.convertir_ticket_en_ot(:'tk', :tv) as nueva \gset
select version as v from public.ordenes_trabajo where id = :'nueva' \gset
select public.asignar_tecnicos_ot(:'nueva', array[:'tec']::uuid[], :'tec', :v) as v \gset
reset role;
select is((select string_agg(tipo, ',' order by tipo) from public.notificaciones where usuario_id = :'enc'), 'local.ot_nueva,local.tecnico',
  'Con la OT creada recibe una sola noticia de la OT, no dos');
select pruebas.como(:'tec');
set local role authenticated;
select public.cambiar_estado_ot(:'nueva', 'en_curso', null, :v) as v \gset
select public.cambiar_estado_ot(:'nueva', 'pausada', 'Falta repuesto', :v) as v \gset
select public.cambiar_estado_ot(:'nueva', 'en_curso', null, :v) as v \gset
select public.cambiar_estado_ot(:'nueva', 'finalizada', null, :v) as v \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'nueva', 'devuelta', 'Falta la foto', :v) as v \gset
reset role;
select pruebas.como(:'tec');
set local role authenticated;
select public.cambiar_estado_ot(:'nueva', 'en_curso', null, :v) as v \gset
select public.cambiar_estado_ot(:'nueva', 'finalizada', null, :v) as v \gset
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'enc' and tipo = 'local.ot_estado'), 3,
  'Empezó, en pausa y terminada: una vez cada uno');
select is((select count(*)::int from public.notificaciones where usuario_id = :'admin_a' and tipo = 'ot.finalizada'), 2,
  'A quien valida se le avisa cada vez que hay algo para validar');
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_ot(:'nueva', 'validada', null, :v) as v \gset
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'enc' and tipo = 'ticket.estado'), 1, 'Y al final, que quedó resuelto');

select * from finish();
rollback;
