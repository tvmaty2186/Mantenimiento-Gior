begin;
\ir ../helpers/comunes.psql
select plan(28);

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
insert into public.herramientas (empresa_id, codigo, nombre) values (:'emp_a', 'TAL-01', 'Taladro') returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre) values (:'emp_a', 'PIN-01', 'Pinza') returning id as pinza \gset
reset role;

select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_herramienta(:'taladro', :'tecnico', 'prestamo', null, null, null, null) as a1 \gset
select public.entregar_herramienta(:'pinza', :'tecnico', 'asignacion', null, null, null, null) as a2 \gset
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.confirmar_entrega(:'a1', :firma::jsonb);
select public.confirmar_entrega(:'a2', :firma::jsonb);
select throws_ok(format($$ select public.firmar_devolucion(%L, %L) $$, :'a1', :firma), '22023', null, 'Antes de devolverla no hay nada para firmar');
select throws_ok(format($$ select public.devolver_herramienta(%L, 'ok', null) $$, :'a1'), '42501', null, 'El técnico no se recibe a sí mismo');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.devolver_herramienta(%L, 'ok', null) $$, :'a1'), '42501', null, 'Otra empresa no la recibe');
reset role;

-- El pañol la recibe sin firma y queda libre en el momento.
select pruebas.como(:'panol');
set local role authenticated;
select is(public.devolver_herramienta(:'a1', 'ok', null)::text, 'disponible', 'Queda disponible sin esperar la firma');
select is(public.devolver_herramienta(:'a2', 'danada', 'Punta rota')::text, 'en_reparacion', 'La dañada va a reparación');
select throws_ok(format($$ select public.firmar_devolucion(%L, %L) $$, :'a1', :firma), '42501', null, 'El pañol no firma por el técnico');
select lives_ok(format($$ select public.entregar_herramienta(%L, %L, 'asignacion', null, null, null, null) $$, :'taladro', :'tecnico2'), 'Se puede dar a otro');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'herramienta.devuelta' and entidad = 'asignaciones_herramienta'), 2,
  'Al técnico le llegan para firmar');

select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.firmar_devolucion(%L, %L) $$, :'a1', :firma), '42501', null, 'Otro técnico no la firma');
select throws_ok(format($$ select public.objetar_devolucion(%L, 'x') $$, :'a1'), '42501', null, 'Ni la objeta');
select is(jsonb_array_length(public.devoluciones_para_firmar(:'emp_a')), 0, 'Ni la ve');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is(jsonb_array_length(public.devoluciones_para_firmar(:'emp_a')), 0, 'Otra empresa tampoco');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select is((select x ->> 'herramienta' || ' / ' || (x ->> 'como') || ' / ' || (x ->> 'recibio') from jsonb_array_elements(public.devoluciones_para_firmar(:'emp_a')) x
  where x ->> 'id' = :'a2'), 'Pinza (PIN-01) / Dañada. Punta rota / panol', 'Ve cómo la registraron');
select is((public.resumen_app(:'emp_a') ->> 'devoluciones')::int, 2, 'El inicio de la app las cuenta');
select throws_ok(format($$ select public.firmar_devolucion(%L, null) $$, :'a1'), '22023', 'Falta tu firma.', 'Sin firma no');
select isnt(public.firmar_devolucion(:'a1', :firma::jsonb), null, 'Firma la del taladro');
select throws_ok(format($$ select public.firmar_devolucion(%L, %L) $$, :'a1', :firma), '22023', null, 'Una sola vez');
select throws_ok(format($$ select public.objetar_devolucion(%L, 'x') $$, :'a1'), '22023', null, 'Firmada no se objeta');
select throws_ok(format($$ select public.objetar_devolucion(%L, ' ') $$, :'a2'), '22023', 'Contá qué pasó.', 'Pide qué pasó');
select isnt(public.objetar_devolucion(:'a2', 'Ya estaba rota'), null, 'No está de acuerdo con la pinza');
select throws_ok(format($$ select public.firmar_devolucion(%L, %L) $$, :'a2', :firma), '22023', null, 'Objetada no se firma');
select is(jsonb_array_length(public.devoluciones_para_firmar(:'emp_a')), 0, 'No le queda nada');
reset role;
select is((select estado::text || '/' || comentario || '/' || (firma is not null)::text from public.herramienta_movimientos where asignacion_id = :'a1' and tipo = 'firma_devolucion'),
  'disponible/Volvió bien/true', 'La firma queda en el historial con el estado en que volvió');
select is((select estado::text from public.herramientas where id = :'taladro'), 'asignada', 'Firmar no toca la herramienta que ya tiene otro');
select is((select count(*)::int from public.notificaciones where usuario_id = :'panol' and titulo in ('tecnico firmó la devolución: Taladro', 'tecnico no está de acuerdo: Pinza')), 2,
  'Al pañol le llegan la firma y el desacuerdo');

-- Sin nada para firmar: nunca firmó que la recibió, o no la devolvió.
select pruebas.como(:'panol');
set local role authenticated;
select id as a3 from public.asignaciones_herramienta where herramienta_id = :'taladro' and devuelta_en is null \gset
select public.devolver_herramienta(:'a3', 'ok', null);
select public.entregar_herramienta(:'taladro', :'tecnico2', 'asignacion', null, null, null, null) as a4 \gset
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select is(jsonb_array_length(public.devoluciones_para_firmar(:'emp_a')), 0, 'Si no firmó que la recibió, no firma la devolución');
select public.confirmar_entrega(:'a4', :firma::jsonb);
reset role;
select pruebas.como(:'panol');
set local role authenticated;
select public.devolver_herramienta(:'a4', 'no_devuelta', 'La perdió');
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select is(jsonb_array_length(public.devoluciones_para_firmar(:'emp_a')), 0, 'No devuelta: tampoco');
reset role;
select throws_ok(format($$ update public.asignaciones_herramienta set devolucion_objetada_en = now() where id = %L $$, :'a1'), '23514', null, 'Firmada y objetada a la vez, no');

select * from finish();
rollback;
