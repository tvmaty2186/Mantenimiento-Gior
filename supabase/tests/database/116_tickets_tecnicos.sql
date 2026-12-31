begin;
\ir ../helpers/comunes.psql
select plan(48);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')),
  (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'));
insert into public.locales (empresa_id, codigo, nombre, activo) values (:'emp_a', 'PAL', 'Palermo', true) returning id as loc \gset
insert into public.locales (empresa_id, codigo, nombre, activo) values (:'emp_a', 'BEL', 'Belgrano', true) returning id as loc2 \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Refrigeración de prueba') returning id as area \gset
insert into public.equipos (empresa_id, local_id, codigo, nombre, area_gestion_id) values (:'emp_a', :'loc', 'HEL-1', 'Heladera', :'area') returning id as equipo \gset
reset role;
select id as mem_c from public.membresias where usuario_id = :'coord' \gset
select id as mem_e from public.membresias where usuario_id = :'enc' \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'mem_c', :'loc'), (:'mem_e', :'loc');
select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.locales (empresa_id, codigo, nombre, activo) values (:'emp_b', 'B', 'Local B', true) returning id as loc_b \gset
reset role;

-- El técnico reporta.
select gen_random_uuid() as op, gen_random_uuid() as op2, gen_random_uuid() as op3 \gset
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.reportar_problema(null, %L, %L, null, null, 'x', 'No enfría', 'alta', 'proveedor') $$, :'emp_a', :'loc'), '22023', null, 'Sin operación no entra');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, %L, null, null, 'x', ' ', 'alta', 'proveedor') $$, :'emp_a', :'loc'), '22023', null, 'Hay que contar qué pasa');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, %L, null, null, 'x', 'No enfría', 'alta', null) $$, :'emp_a', :'loc'), '22023', null, 'Hay que decir qué hace falta');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, null, null, null, 'x', 'No enfría', 'alta', 'proveedor') $$, :'emp_a'), '22023', null, 'Hay que elegir el local');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, %L, null, null, 'x', 'No enfría', 'alta', 'proveedor') $$, :'emp_a', :'loc_b'), '22023', null, 'Un local de otra empresa no vale');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, %L, null, null, 'x', 'No enfría', 'alta', 'proveedor') $$, :'emp_b', :'loc_b'), '42501', null, 'En otra empresa no puede');
select throws_ok(format($$ select public.reportar_problema(gen_random_uuid(), %L, %L, %L, null, 'x', 'No enfría', 'alta', 'proveedor') $$, :'emp_a', :'loc2', :'equipo'), '22023', null, 'El equipo tiene que ser del local');
select public.reportar_problema(:'op', :'emp_a', :'loc', :'equipo', null, 'Heladera – no enfría', 'No enfría, parece el compresor', 'urgente', 'proveedor') as tk \gset
select is(public.reportar_problema(:'op', :'emp_a', :'loc', :'equipo', null, 'Heladera – no enfría', 'No enfría, parece el compresor', 'urgente', 'proveedor'), :'tk'::uuid, 'Mandarlo dos veces devuelve el mismo');
select throws_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo) values (%L, %L, 'x') $$, :'emp_a', :'loc'), '42501', null, 'Por afuera no crea tickets');
select is((select count(*)::int from public.tickets), 0, 'No entra a la gestión de tickets');
select is((select count(*)::int from public.problemas_abiertos_del_local(:'emp_a', :'loc')), 1, 'Ve que ya está avisado');
select is((select count(*)::int from public.problemas_abiertos_del_local(:'emp_b', :'loc_b')), 0, 'De otra empresa no ve nada');
select is(jsonb_array_length(public.informe_diario(:'emp_a', :'tecnico', privado.hoy_ar()) -> 'problemas'), 1, 'Está en su informe');
select is(public.informe_diario(:'emp_a', :'tecnico', privado.hoy_ar()) -> 'problemas' -> 0 ->> 'equipo', 'Heladera', 'Con el equipo');
select ok(privado.puede_subir_entidad('ticket', :'tk', :'emp_a'), 'Puede sumar fotos a su problema');
select ok(privado.puede_ver_entidad('ticket', :'tk', :'emp_a'), 'Y verlas');
reset role;
select is((select tipo || ' ' || hace_falta || ' ' || atencion::text || ' ' || estado::text from public.tickets where id = :'tk'), 'tecnico proveedor inmediata abierto', 'Queda como técnico');
select is((select area_gestion_id from public.tickets where id = :'tk'), :'area'::uuid, 'Con la especialidad del equipo');
select is((select creado_por from public.tickets where id = :'tk'), :'tecnico'::uuid, 'A nombre del técnico');
select is((select count(*)::int from public.tickets), 1, 'Uno solo');
select is((select titulo from public.notificaciones where usuario_id = :'coord' and tipo = 'ticket.nuevo'), 'Problema urgente: Heladera – no enfría', 'Le avisa al coordinador del local');
select is((select count(*)::int from public.notificaciones where usuario_id = :'admin_a' and tipo = 'ticket.nuevo'), 1, 'Y al gerente');
select is((select count(*)::int from public.notificaciones where usuario_id = :'enc' and tipo = 'ticket.nuevo'), 0, 'Al encargado no');

-- Otro técnico no toca lo que no es suyo.
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.reportar_problema(%L, %L, %L, null, null, 'x', 'Otra cosa', 'alta', 'proveedor') $$, :'op', :'emp_a', :'loc'), '42501', null, 'La operación de otro no se usa');
select ok(not privado.puede_subir_entidad('ticket', :'tk', :'emp_a'), 'No suma fotos al de otro');
select ok(not privado.puede_ver_entidad('ticket', :'tk', :'emp_a'), 'Ni las ve');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tickets), 0, 'Otra empresa no lo ve');
reset role;

-- El encargado lo ve y nada más.
select pruebas.como(:'enc');
set local role authenticated;
select is((select tipo from public.tickets where id = :'tk'), 'tecnico', 'El encargado ve que está avisado');
select throws_ok(format($$ insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'Hola') $$, :'emp_a', :'tk'), '42501', null, 'No escribe');
select ok(not privado.puede_subir_entidad('ticket', :'tk', :'emp_a'), 'No suma fotos');
select throws_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo, tipo) values (%L, %L, 'x', 'tecnico') $$, :'emp_a', :'loc'), '42501', null, 'No puede hacerlo pasar por técnico');
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'loc', 'Gotea la canilla') returning id as tk_l \gset
select is((select tipo from public.tickets where id = :'tk_l'), 'local', 'Lo suyo es del local');
select lives_ok(format($$ insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'Hola') $$, :'emp_a', :'tk_l'), 'En el suyo sí escribe');
reset role;

-- El coordinador regional lo pasa a OT, solo en sus locales.
select pruebas.como(:'coord');
set local role authenticated;
select public.convertir_ticket_en_ot(:'tk', (select version from public.tickets where id = :'tk')) as ot \gset
select ok(:'ot' is not null, 'El coordinador arma la OT');
select throws_ok(format($$ insert into public.ordenes_trabajo (empresa_id, local_id, titulo, tipo) values (%L, %L, 'x', 'correctiva') $$, :'emp_a', :'loc2'), '42501', null, 'En otro local no');
select lives_ok(format($$ insert into public.ticket_mensajes (empresa_id, ticket_id, texto) values (%L, %L, 'Mañana va el service') $$, :'emp_a', :'tk'), 'El coordinador escribe');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo in ('ticket.estado', 'ticket.mensaje')), 2, 'Al técnico le llega cómo sigue');
select is((select estado::text from public.tickets where id = :'tk'), 'convertido_en_ot', 'Queda con OT');

-- Terminada la OT, lo cierra quien gestiona y no el local.
select set_config('app.cambio_estado_ticket', 'si', true);
update public.tickets set estado = 'resuelto' where id in (:'tk', :'tk_l');
select set_config('app.cambio_estado_ticket', '', true);
select version as v from public.tickets where id = :'tk' \gset
select version as vl from public.tickets where id = :'tk_l' \gset
select pruebas.como(:'enc');
set local role authenticated;
select throws_ok(format($$ select public.cambiar_estado_ticket(%L, 'cerrado', null, %s) $$, :'tk', :'v'), '42501', null, 'El encargado no cierra el técnico');
select lives_ok(format($$ select public.cambiar_estado_ticket(%L, 'cerrado', null, %s) $$, :'tk_l', :'vl'), 'El suyo sí');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select lives_ok(format($$ select public.cambiar_estado_ticket(%L, 'cerrado', null, %s) $$, :'tk', :'v'), 'El coordinador lo cierra');
reset role;

-- Desde una OT: toma el local de la OT y solo si la ve.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.ordenes_trabajo (empresa_id, local_id, titulo, tipo) values (:'emp_a', :'loc2', 'Cambiar lámpara', 'correctiva') returning id as ot2 \gset
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.reportar_problema(%L, %L, null, null, %L, 'x', 'Se cae el cielorraso', 'media', 'coordinador') $$, :'op2', :'emp_a', :'ot2'), '42501', null, 'Una OT ajena no vale');
reset role;
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot2', :'tecnico', true);
select pruebas.como(:'tecnico');
set local role authenticated;
select public.reportar_problema(:'op2', :'emp_a', null, null, :'ot2', null, 'Se cae el cielorraso', 'media', 'coordinador') as tk2 \gset
reset role;
select is((select local_id from public.tickets where id = :'tk2'), :'loc2'::uuid, 'Toma el local de la OT');
select is((select reportado_en_ot_id::text || coalesce(ot_id::text, '') from public.tickets where id = :'tk2'), :'ot2', 'Recuerda en qué OT lo encontró');
select is((select titulo from public.tickets where id = :'tk2'), 'Se cae el cielorraso', 'Sin título usa lo que contó');
select is((select count(*)::int from public.notificaciones where usuario_id = :'coord' and tipo = 'ticket.nuevo' and entidad_id = :'tk2'), 0, 'Al coordinador de otro local no le llega');

-- En automático, lo que reporta un técnico espera a una persona.
insert into public.config_despacho (empresa_id, modo, tickets_a_ot) values (:'emp_a', 'automatico', true)
  on conflict (empresa_id) do update set modo = 'automatico', tickets_a_ot = true;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.reportar_problema(:'op3', :'emp_a', :'loc', :'equipo', null, null, 'Otra vez no enfría', 'alta', 'otro_tecnico') as tk3 \gset
reset role;
select is((select estado::text from public.tickets where id = :'tk3'), 'abierto', 'El despacho automático no lo toca');
select has_index('public', 'tickets', 'tickets_reportado_en_ot_idx', 'La relación con la OT tiene índice');

select * from finish();
rollback;
