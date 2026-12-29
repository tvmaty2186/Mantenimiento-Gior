begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 156: un responsable por vehículo, control al recibir, eventos que viajan con el vehículo, multas y aislamiento.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('sup@a.test') as sup \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.crear_usuario('luis@a.test') as luis \gset
select pruebas.crear_usuario('maria@a.test') as maria \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'luis', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'maria', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (:'emp_a', :'m_sup', :'maria');
create function pruebas.avisos(p uuid, p_titulo text) returns integer language sql security definer as
  $$ select count(*)::int from public.notificaciones where usuario_id = p and titulo like p_titulo $$;

select pruebas.como(:'coord');
set local role authenticated;
insert into public.vehiculos (empresa_id, nombre, patente, kilometros) values (:'emp_a', 'Kangoo 1', 'AB123CD', 99000) returning id as k1 \gset
insert into public.vehiculos (empresa_id, nombre) values (:'emp_a', 'Partner 2') returning id as p2 \gset
select throws_ok(format($$ insert into public.vehiculo_entregas (empresa_id, vehiculo_id, usuario_id, estado) values (%L, %L, %L, 'pendiente') $$, :'emp_a', :'k1', :'juan'), '42501', null, 'Las entregas, solo con las funciones');
select throws_ok(format($$ update public.vehiculo_multas set pagada_en = now() $$), '42501', null, 'Las multas también');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 99000, true, true, true, true, true) $$, :'emp_a', :'k1'), '42501', null, 'Coordinación no lleva vehículos');
reset role;

-- ---- Tomar uno libre: el control es obligatorio
select pruebas.como(:'juan');
set local role authenticated;
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 99010, true, null, true, true, true) $$, :'emp_a', :'k1'), '22023', 'Falta completar el control.', 'Control completo');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, null, true, true, true, true, true) $$, :'emp_a', :'k1'), '22023', null, 'Con kilómetros');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 98999, true, true, true, true, true) $$, :'emp_a', :'k1'), '22023', 'La última vez tenía 99.000 km. Revisá el número.', 'Los kilómetros no bajan');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 990100, true, true, true, true, true) $$, :'emp_a', :'k1'), '22023', null, 'Ni saltan de más');
select public.recibir_vehiculo(:'emp_a', :'k1', 99010, true, true, true, true, true) as e1 \gset
select is(public.mi_vehiculo(:'emp_a') -> 'actual' ->> 'vehiculo_id', :'k1', 'Lo tiene él');
select is(public.mi_cuadrilla(:'emp_a') -> 'vehiculo' ->> 'nombre', 'Kangoo 1', 'Lo ve en su tarjeta');
select is(public.resumen_app(:'emp_a') -> 'vehiculo' ->> 'nombre', 'Kangoo 1', 'Y en el Inicio');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 99010, true, true, true, true, true) $$, :'emp_a', :'k1'), '22023', null, 'No lo toma dos veces');
reset role;
select is((select kilometros from public.vehiculos where id = :'k1'), 99010, 'Quedan los kilómetros');

-- ---- Entregar: sigue a nombre del que lo tiene hasta que el otro lo recibe
select pruebas.como(:'luis');
set local role authenticated;
select throws_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'maria'), '42501', null, 'No entrega lo que no tiene');
select throws_ok(format($$ select public.cargar_kilometros(%L, %L, 99500) $$, :'emp_a', :'k1'), '42501', null, 'Ni le carga kilómetros');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select throws_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'enc'), '22023', null, 'Al encargado de local no se le entrega');
select throws_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'admin_b'), '22023', null, 'Ni a alguien de otra empresa');
select public.entregar_vehiculo(:'emp_a', :'k1', :'luis');
select is(public.mi_vehiculo(:'emp_a') -> 'actual' ->> 'vehiculo_id', :'k1', 'Sigue a su nombre');
reset role;
select is(pruebas.avisos(:'luis', '%te entrega Kangoo 1'), 1, 'Le avisa al que lo recibe');
select id as pend from public.vehiculo_entregas where estado = 'pendiente' \gset
select pruebas.como(:'maria');
set local role authenticated;
select throws_ok(format($$ select public.cancelar_entrega_vehiculo(%L) $$, :'pend'), '42501', null, 'Un tercero no se mete');
reset role;
select pruebas.como(:'luis');
set local role authenticated;
select is(jsonb_array_length(public.mi_vehiculo(:'emp_a') -> 'recibir'), 1, 'Le aparece para recibir');
select public.cancelar_entrega_vehiculo(:'pend');
reset role;
select is(pruebas.avisos(:'juan', '%no recibió Kangoo 1'), 1, 'Si no lo recibe, el otro se entera');

-- ---- Eventos: uno a mano y dos automáticos
select pruebas.como(:'coord');
set local role authenticated;
select public.crear_evento_vehiculo(:'emp_a', :'k1', 'Lavar la unidad', null, privado.hoy_ar() + 2) as ev \gset
insert into public.vehiculo_reglas (empresa_id, vehiculo_id, titulo, tipo, valor, aviso_antes) values (:'emp_a', :'k1', 'Service de los 100.000 km', 'a_km', 100000, 500);
insert into public.vehiculo_reglas (empresa_id, titulo, tipo, valor, aviso_antes) values (:'emp_a', 'Cambio de aceite', 'cada_km', 10000, 100) returning id as r_aceite \gset
insert into public.vehiculo_reglas (empresa_id, titulo, tipo, valor, aviso_antes) values (:'emp_a', 'Matafuego', 'cada_meses', 12, 15);
select throws_ok(format($$ insert into public.vehiculo_reglas (empresa_id, titulo, tipo, valor) values (%L, 'Mal', 'cada_meses', 500) $$, :'emp_a'), '23514', null, 'No acepta cualquier valor');
reset role;
select is(pruebas.avisos(:'juan', 'Lavar la unidad: Kangoo 1'), 1, 'El evento a mano le llega al que lo tiene');
select is((select count(*)::int from public.vehiculo_eventos where vehiculo_id = :'k1' and estado = 'pendiente'), 4, 'Uno abierto por regla');
select is((select count(*)::int from public.vehiculo_eventos where vehiculo_id = :'p2'), 1, 'Sin kilómetros, solo los de fecha');
select is((select vence_km from public.vehiculo_eventos where vehiculo_id = :'k1' and regla_id = :'r_aceite'), 100000, 'El próximo múltiplo');
select pruebas.como(:'juan');
set local role authenticated;
select is(jsonb_array_length(public.mi_vehiculo(:'emp_a') -> 'eventos'), 1, 'Los que faltan mucho no molestan');
select public.cargar_kilometros(:'emp_a', :'k1', 99600);
select is(jsonb_array_length(public.mi_vehiculo(:'emp_a') -> 'eventos'), 2, 'Al acercarse, aparece');
reset role;
select is(pruebas.avisos(:'juan', 'Service de los 100.000 km: Kangoo 1'), 1, 'Y le avisa');
select is(pruebas.avisos(:'coord', 'Service de los 100.000 km: Kangoo 1'), 1, 'A coordinación también');
select privado.revisar_eventos();
select is(pruebas.avisos(:'juan', 'Service de los 100.000 km: Kangoo 1'), 1, 'Una sola vez');

-- ---- Otro lo toma directo: cambia de mano, viajan los pendientes y el anterior contesta
select pruebas.como(:'luis');
set local role authenticated;
select public.recibir_vehiculo(:'emp_a', :'k1', 99640, true, false, true, true, false, 'Vino en reserva') as e2 \gset
select throws_ok(format($$ select public.responder_entrega_vehiculo(%L, true) $$, :'e2'), '42501', null, 'No se contesta a sí mismo');
reset role;
select is((select count(*)::int from public.vehiculo_entregas where vehiculo_id = :'k1' and estado = 'vigente'), 1, 'Un solo responsable');
select is((select hasta from public.vehiculo_entregas where id = :'e1'), (select desde from public.vehiculo_entregas where id = :'e2'), 'Sin huecos en el historial');
select is((select cuerpo from public.notificaciones where usuario_id = :'juan' and titulo like '%recibió Kangoo 1' and titulo not like '%no recibió%'),
          'Mal: combustible y ruedas. Lo demás, bien. 99.640 km. “Vino en reserva”', 'El anterior ve cómo lo recibió');
select is(pruebas.avisos(:'coord', 'Kangoo 1 necesita atención'), 1, 'Si algo está mal, se entera coordinación');
select is(pruebas.avisos(:'luis', 'Kangoo 1 viene con 2 pendientes'), 1, 'Los pendientes viajan con el vehículo');
select pruebas.como(:'juan');
set local role authenticated;
select is(jsonb_array_length(public.mi_vehiculo(:'emp_a') -> 'contestar'), 1, 'Le queda para contestar');
select public.responder_entrega_vehiculo(:'e2', false);
select throws_ok(format($$ select public.responder_entrega_vehiculo(%L, true) $$, :'e2'), '22023', null, 'Una sola vez');
select throws_ok(format($$ select public.cerrar_evento_vehiculo(%L, true) $$, :'ev'), '42501', null, 'Ya no cierra sus pendientes');
reset role;
select is(pruebas.avisos(:'coord', 'Kangoo 1: no coinciden'), 1, 'Si no fue así, se entera coordinación');
select pruebas.como(:'luis');
set local role authenticated;
select throws_ok(format($$ select public.cerrar_evento_vehiculo(%L, false) $$, :'ev'), '42501', null, 'El técnico no cancela eventos');
select public.cerrar_evento_vehiculo(:'ev', true);
reset role;
select is(pruebas.avisos(:'coord', 'Hecho: Lavar la unidad%'), 1, 'Coordinación ve que se hizo');

-- ---- Al cerrar uno automático nace el siguiente; el de "al llegar a" no se repite
select id as ev_a from public.vehiculo_eventos where vehiculo_id = :'k1' and regla_id = :'r_aceite' and estado = 'pendiente' \gset
select id as ev_s from public.vehiculo_eventos where vehiculo_id = :'k1' and titulo like 'Service%' and estado = 'pendiente' \gset
select pruebas.como(:'coord');
set local role authenticated;
select public.cerrar_evento_vehiculo(:'ev_a', true);
select public.cerrar_evento_vehiculo(:'ev_s', true);
reset role;
select is((select vence_km from public.vehiculo_eventos where vehiculo_id = :'k1' and regla_id = :'r_aceite' and estado = 'pendiente'), 109640, 'Cuenta desde que se hizo');
select is((select count(*)::int from public.vehiculo_eventos where vehiculo_id = :'k1' and titulo like 'Service%' and estado = 'pendiente'), 0, 'El de los 100.000 es una vez');
select pruebas.como(:'coord');
set local role authenticated;
update public.vehiculo_reglas set activo = false where id = :'r_aceite';
reset role;
select is((select count(*)::int from public.vehiculo_eventos where regla_id = :'r_aceite' and estado = 'pendiente'), 0, 'Al apagar la regla se van sus pendientes');

-- ---- Multas: quién lo tenía
update public.vehiculo_entregas set desde = privado.hoy_ar() - 10 + time '08:00' where id = :'e1';
update public.vehiculo_entregas set hasta = (privado.hoy_ar() - 3 + time '14:00') at time zone 'America/Argentina/Buenos_Aires' where id = :'e1';
update public.vehiculo_entregas set desde = (privado.hoy_ar() - 3 + time '14:00') at time zone 'America/Argentina/Buenos_Aires' where id = :'e2';
select pruebas.como(:'coord');
set local role authenticated;
select is(public.quien_tenia_vehiculo(:'emp_a', :'k1', privado.hoy_ar() - 3, '10:32') -> 0 ->> 'id', :'juan', 'A la mañana, uno');
select is(public.quien_tenia_vehiculo(:'emp_a', :'k1', privado.hoy_ar() - 3, '14:00') -> 0 ->> 'id', :'luis', 'A la hora del cambio, el nuevo');
select is(jsonb_array_length(public.quien_tenia_vehiculo(:'emp_a', :'k1', privado.hoy_ar() - 3)), 2, 'Sin hora, los dos de ese día');
select is(jsonb_array_length(public.quien_tenia_vehiculo(:'emp_a', :'k1', privado.hoy_ar() - 30)), 0, 'Antes, nadie');
select throws_ok(format($$ select public.guardar_multa_vehiculo(%L, null, %L, %L, privado.hoy_ar() + 1, null, 'X', null, null, null, null) $$, :'emp_a', :'k1', :'juan'), '22023', null, 'No del futuro');
select public.guardar_multa_vehiculo(:'emp_a', null, :'k1', :'juan', privado.hoy_ar() - 3, '10:32', 'Exceso de velocidad', 'Av. General Paz 4500', 'A-1', 185000, privado.hoy_ar() + 20) as m1 \gset
reset role;
select is(pruebas.avisos(:'juan', 'Llegó una multa de Kangoo 1'), 1, 'Le avisa al que lo llevaba');
select pruebas.como(:'luis');
set local role authenticated;
select is((select count(*)::int from public.vehiculo_multas), 0, 'Los demás no la ven');
select throws_ok(format($$ select public.responder_multa_vehiculo(%L, true) $$, :'m1'), '42501', null, 'Ni la contestan');
select throws_ok(format($$ select public.guardar_multa_vehiculo(%L, null, %L, %L, privado.hoy_ar(), null, 'X', null, null, null, null) $$, :'emp_a', :'k1', :'juan'), '42501', null, 'Ni cargan multas');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.vehiculo_multas), 1, 'Ve la suya');
select public.responder_multa_vehiculo(:'m1', false);
reset role;
select is(pruebas.avisos(:'coord', 'Multa de Kangoo 1%'), 1, 'Si no era, vuelve a coordinación');
select pruebas.como(:'coord');
set local role authenticated;
select public.guardar_multa_vehiculo(:'emp_a', :'m1', :'k1', :'luis', privado.hoy_ar() - 3, '10:32', 'Exceso de velocidad', null, 'A-1', 185000, null, null, false, 2);
select throws_ok(format($$ select public.guardar_multa_vehiculo(%L, %L, %L, %L, privado.hoy_ar(), null, 'X', null, null, null, null, null, false, 1) $$, :'emp_a', :'m1', :'k1', :'luis'), '40001', null, 'No pisa lo que cambió otro');
reset role;
select is(pruebas.avisos(:'luis', 'Llegó una multa de Kangoo 1'), 1, 'Al pasarla, avisa al nuevo');
select is((select era_yo from public.vehiculo_multas where id = :'m1'), null, 'Y contesta de nuevo');

-- ---- El panel: coordinación lo pasa y el supervisor solo mueve a los suyos
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'maria'), '42501', null, 'No toca el de un técnico ajeno');
select public.entregar_vehiculo(:'emp_a', :'p2', :'maria');
select throws_ok(format($$ select public.estado_vehiculos(%L) $$, :'emp_a'), '42501', null, 'Ni administra vehículos');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select is((public.cuadrillas_del_dia(:'emp_a', privado.hoy_ar()) -> 'sueltos' @> '[{"vehiculo": {"nombre": "Partner 2", "pendiente": true}}]'), true, 'Se ve que falta recibirlo');
select public.entregar_vehiculo(:'emp_a', :'k1', :'maria');
reset role;
select is(pruebas.avisos(:'luis', 'Entregale Kangoo 1 a%'), 1, 'Le dice al que lo tiene');
select is((select count(*)::int from public.vehiculo_entregas where usuario_id = :'maria' and estado = 'pendiente'), 1, 'Uno por recibir');
select pruebas.como(:'maria');
set local role authenticated;
select public.recibir_vehiculo(:'emp_a', :'k1', 99700, true, true, true, true, true);
select public.armar_cuadrilla(:'emp_a', array[:'juan']::uuid[]) as c1 \gset
reset role;
select id as i_juan from public.cuadrilla_integrantes where cuadrilla_id = :'c1' and usuario_id = :'juan' \gset
select pruebas.como(:'juan');
set local role authenticated;
select public.responder_cuadrilla(:'i_juan', true);
select is(public.mi_cuadrilla(:'emp_a') -> 'cuadrillas' -> 0 -> 'vehiculo' ->> 'conductor_id', :'maria', 'La cuadrilla va en el de su integrante');
reset role;
-- Toma otro: el que tenía queda libre
select pruebas.como(:'maria');
set local role authenticated;
select public.recibir_vehiculo(:'emp_a', :'p2', 50000, true, true, true, true, true);
reset role;
select is((select count(*)::int from public.vehiculo_entregas where estado = 'vigente'), 1, 'Uno por persona: el anterior queda libre');
select pruebas.como(:'coord');
set local role authenticated;
select is(jsonb_array_length(public.historial_vehiculo(:'emp_a', :'k1') -> 'entregas'), 3, 'El historial queda');
update public.vehiculos set activo = false where id = :'p2';
reset role;
select is((select count(*)::int from public.vehiculo_entregas where estado = 'vigente'), 0, 'Fuera de servicio, nadie lo tiene');

-- ---- El encargado de local, afuera de todo
select pruebas.como(:'enc');
set local role authenticated;
select is(public.mi_vehiculo(:'emp_a') ->> 'puede', 'false', 'No maneja vehículos');
select throws_ok(format($$ select public.recibir_vehiculo(%L, %L, 99999, true, true, true, true, true) $$, :'emp_a', :'k1'), '42501', null, 'Ni los toma');
select throws_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'juan'), '42501', null, 'Ni los da');
select is((select count(*)::int from public.vehiculo_entregas) + (select count(*)::int from public.vehiculo_multas)
        + (select count(*)::int from public.vehiculo_eventos) + (select count(*)::int from public.vehiculo_reglas), 0, 'Ni ve nada');
reset role;

-- ---- Aislamiento
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.vehiculo_entregas), 0, 'Otra empresa no ve las entregas');
select is((select count(*)::int from public.vehiculo_reglas), 0, 'Ni las reglas');
select is((select count(*)::int from public.vehiculo_eventos), 0, 'Ni los eventos');
select is((select count(*)::int from public.vehiculo_multas), 0, 'Ni las multas');
select throws_ok(format($$ select public.estado_vehiculos(%L) $$, :'emp_a'), '42501', null, 'Ni el estado');
select throws_ok(format($$ select public.historial_vehiculo(%L, %L) $$, :'emp_b', :'k1'), '42501', null, 'Ni el historial con su empresa');
select throws_ok(format($$ select public.guardar_multa_vehiculo(%L, null, %L, null, privado.hoy_ar(), null, 'X', null, null, null, null) $$, :'emp_b', :'k1'), '22023', null, 'Ni le carga multas');
select throws_ok(format($$ select public.crear_evento_vehiculo(%L, %L, 'X') $$, :'emp_b', :'k1'), '22023', null, 'Ni eventos');
select throws_ok(format($$ insert into public.vehiculo_reglas (empresa_id, vehiculo_id, titulo, tipo, valor) values (%L, %L, 'X', 'cada_km', 1000) $$, :'emp_b', :'k1'), '22023', null, 'Ni reglas para un vehículo ajeno');
reset role;

select * from finish();
rollback;
