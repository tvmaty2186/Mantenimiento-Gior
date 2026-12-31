begin;
\ir ../helpers/comunes.psql
select plan(24);

\set firma '''[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60]],[[100,100],[110,110],[120,120],[130,130],[140,140],[150,150]]]'''

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
reset role;

select pruebas.como(:'panol');
set local role authenticated;
insert into public.herramientas (empresa_id, codigo, nombre, modalidad, plazo_dias) values (:'emp_a', 'TAL-01', 'Taladro', 'ambas', 3) returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre, modalidad) values (:'emp_a', 'MAN-01', 'Manómetro', 'asignacion') returning id as mano \gset
select public.entregar_herramienta(:'taladro', :'tecnico', 'prestamo', null, null, null, null) as prest \gset
select public.entregar_herramienta(:'mano', :'tecnico', 'asignacion', null, null, null, null) as asig \gset
reset role;
select privado.hoy_ar() + 10 as dia, privado.hoy_ar() + 20 as dia2 \gset
select devolucion_prevista_en as vence from public.asignaciones_herramienta where id = :'prest' \gset

-- Sin firmar todavía no se pide.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.pedir_mas_dias(%L, %L, null) $$, :'prest', :'dia'), '22023', null, 'Primero la firma');
select public.confirmar_entrega(:'prest', :firma::jsonb);
select public.confirmar_entrega(:'asig', :firma::jsonb);
select throws_ok(format($$ select public.pedir_mas_dias(%L, %L, null) $$, :'asig', :'dia'), '22023', null, 'Lo asignado no vence');
select throws_ok(format($$ select public.pedir_mas_dias(%L, %L, null) $$, :'prest', privado.hoy_ar()), '22023', null, 'Tiene que ser después de la devolución');
select throws_ok(format($$ select public.pedir_mas_dias(%L, %L, null) $$, :'prest', privado.hoy_ar() + 91), '22023', null, 'Hasta 90 días');
select throws_ok(format($$ select public.pedir_mas_dias(%L, null, null) $$, :'prest'), '22023', null, 'Falta el día');
select lives_ok(format($$ select public.pedir_mas_dias(%L, %L, '  Sigue la obra ') $$, :'prest', :'dia'), 'Pide más días');
select lives_ok(format($$ select public.pedir_mas_dias(%L, %L, 'Sigue la obra') $$, :'prest', :'dia'), 'El mismo pedido otra vez no falla');
select is((select pide_motivo from public.asignaciones_herramienta where id = :'prest'), 'Sigue la obra', 'El técnico ve su pedido');
select throws_ok(format($$ select public.responder_mas_dias(%L, true, null) $$, :'prest'), '42501', null, 'El técnico no se contesta a sí mismo');
select throws_ok(format($$ update public.asignaciones_herramienta set pide_hasta = now() where id = %L $$, :'prest'), '42501', null, 'No se toca a mano');
reset role;
select is((select count(*)::int from public.notificaciones where tipo = 'herramienta.pide_plazo' and usuario_id = :'panol'), 1, 'Le avisa al pañol una sola vez');
select is((select devolucion_prevista_en from public.asignaciones_herramienta where id = :'prest'), :'vence'::timestamptz, 'Pedir no cambia la fecha');

-- Aislamiento: ni otro técnico ni otra empresa.
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.pedir_mas_dias(%L, %L, null) $$, :'prest', :'dia2'), '42501', null, 'Otro técnico no pide por él');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.responder_mas_dias(%L, true, null) $$, :'prest'), '42501', null, 'Otra empresa no contesta');
select is((select count(*)::int from public.asignaciones_herramienta where pide_en is not null), 0, 'Otra empresa no ve el pedido');
reset role;

-- El pañol dice que no.
select pruebas.como(:'panol');
set local role authenticated;
select lives_ok(format($$ select public.responder_mas_dias(%L, false, 'La necesita otro') $$, :'prest'), 'El pañol dice que no');
select throws_ok(format($$ select public.responder_mas_dias(%L, true, null) $$, :'prest'), '22023', null, 'No se contesta dos veces');
reset role;
select is((select devolucion_prevista_en::text || coalesce(pide_en::text, '') from public.asignaciones_herramienta where id = :'prest'), :'vence'::timestamptz::text, 'La fecha sigue igual y el pedido se cierra');
select is((select count(*)::int from public.notificaciones where tipo = 'herramienta.plazo_negado' and usuario_id = :'tecnico' and cuerpo like '%La necesita otro'), 1, 'Le avisa al técnico con el motivo');

-- Vuelve a pedir y se los dan.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.pedir_mas_dias(:'prest', :'dia2', null);
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select lives_ok(format($$ select public.responder_mas_dias(%L, true, null) $$, :'prest'), 'El pañol se los da');
reset role;
select is((select (devolucion_prevista_en at time zone 'America/Argentina/Buenos_Aires')::date from public.asignaciones_herramienta where id = :'prest'), :'dia2'::date, 'Queda el día que pidió');
select is((select pide_en from public.asignaciones_herramienta where id = :'prest'), null, 'El pedido se cierra');
select is((select count(*)::int from public.herramienta_movimientos where asignacion_id = :'prest' and tipo = 'extension' and comentario = 'Pidió más días'), 1, 'Queda en el historial');

-- Devolverla cierra el pedido.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.pedir_mas_dias(:'prest', privado.hoy_ar() + 30, 'Un poco más');
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select public.devolver_herramienta(:'prest', 'ok', null);
reset role;
select is((select pide_motivo from public.asignaciones_herramienta where id = :'prest'), null, 'Al devolverla no queda pedido');

select * from finish();
rollback;
