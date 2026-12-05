begin;
\ir ../helpers/comunes.psql
select plan(31);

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

-- El pañol da de alta herramientas.
select pruebas.como(:'panol');
set local role authenticated;
insert into public.herramientas (empresa_id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias)
  values (:'emp_a', 'tal-01', 'Taladro', 'Bosch', 'SN123', 'ambas', 3) returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre, modalidad)
  values (:'emp_a', 'PIN-01', 'Pinza amperométrica', 'prestamo') returning id as pinza \gset
insert into public.herramientas (empresa_id, codigo, nombre, modalidad)
  values (:'emp_a', 'MAN-01', 'Manómetro', 'asignacion') returning id as mano \gset
select is((select codigo from public.herramientas where id = :'taladro'), 'TAL-01', 'El código queda en mayúsculas');
select throws_ok(format($$ insert into public.herramientas (empresa_id, codigo, nombre) values (%L, 'TAL-01', 'Otro') $$, :'emp_a'),
  '23505', null, 'El código no se repite');
select throws_ok(format($$ update public.herramientas set estado = 'baja' where id = %L $$, :'taladro'),
  '42501', null, 'El estado no se cambia a mano');

-- Préstamo con firma.
select throws_ok(format($$ select public.entregar_herramienta(%L, %L, 'asignacion', null, null, null, null, 'Tec', null, true) $$, :'pinza', :'tecnico'),
  '22023', null, 'Respeta la modalidad permitida');
select throws_ok(format($$ select public.entregar_herramienta(%L, %L, 'prestamo', null, null, null, null, 'Tec', null, false) $$, :'taladro', :'tecnico'),
  '22023', null, 'Sin firma no se entrega');
select public.entregar_herramienta(:'taladro', :'tecnico', 'prestamo', null, 'Obra Palermo', null, null, 'Técnico Uno', :firma::jsonb) as prest \gset
select is((select estado::text from public.herramientas where id = :'taladro'), 'prestada', 'Queda prestada');
select ok((select devolucion_prevista_en between now() + interval '71 hours' and now() + interval '73 hours'
           from public.asignaciones_herramienta where id = :'prest'), 'Usa el plazo de la herramienta');
select throws_ok(format($$ select public.entregar_herramienta(%L, %L, 'prestamo', null, null, null, null, 'Tec', null, true) $$, :'taladro', :'tecnico2'),
  '22023', null, 'No se presta dos veces');
select public.entregar_herramienta(:'mano', :'tecnico', 'asignacion', null, null, null, null, 'Técnico Uno', null, true) as asig \gset
select is((select estado::text from public.herramientas where id = :'mano'), 'asignada', 'Queda asignada');
select is((select count(*)::int from public.herramienta_movimientos where herramienta_id = :'taladro' and tipo = 'entrega' and firma is not null), 1,
  'La entrega guarda la firma');
select throws_ok(format($$ select public.cambiar_estado_herramienta(%L, 'baja', 'Rota', %s) $$, :'mano',
  (select version from public.herramientas where id = :'mano')), '22023', null, 'No se da de baja lo que alguien tiene');
reset role;

select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'herramienta.entregada'), 2, 'Avisa al técnico');

-- El técnico ve solo lo suyo y no entrega.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.herramientas), 2, 'El técnico ve las herramientas que tiene');
select is((select count(*)::int from public.asignaciones_herramienta), 2, 'Y sus asignaciones');
select throws_ok(format($$ select public.devolver_herramienta(%L, 'ok', null, 'Tec', null, true) $$, :'prest'), '42501', null, 'El técnico no se recibe a sí mismo');
select throws_ok(format($$ insert into public.herramientas (empresa_id, codigo, nombre) values (%L, 'X-1', 'X') $$, :'emp_a'), '42501', null, 'El técnico no da de alta');
reset role;

select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.herramientas) + (select count(*)::int from public.asignaciones_herramienta), 0,
  'Otro técnico no ve lo ajeno');
reset role;

-- Avisos de vencimiento.
select is(privado.avisar_prestamos(now() + interval '50 hours'), 1, 'Aviso de por vencer');
select is(privado.avisar_prestamos(now() + interval '50 hours'), 0, 'No repite el aviso');
select is(privado.avisar_prestamos(now() + interval '80 hours'), 1, 'Aviso de vencido');
select is((select count(*)::int from public.notificaciones where tipo = 'herramienta.vencida_panol' and usuario_id = :'panol'), 1, 'Avisa al pañol');

-- Extender y devolver.
select pruebas.como(:'panol');
set local role authenticated;
select throws_ok(format($$ select public.extender_prestamo(%L, now() - interval '1 day', null) $$, :'prest'), '22023', null, 'La extensión es a futuro');
select public.extender_prestamo(:'prest', now() + interval '10 days', 'Sigue la obra');
select is((select avisado_vencido_en from public.asignaciones_herramienta where id = :'prest'), null, 'Extender reinicia los avisos');
select throws_ok(format($$ select public.devolver_herramienta(%L, 'danada', null, 'Tec', null, true) $$, :'prest'), '22023', null, 'Dañada pide nota');
select is(public.devolver_herramienta(:'prest', 'danada', 'Mandril flojo', 'Técnico Uno', null, true)::text, 'en_reparacion', 'Dañada va a reparación');
select throws_ok(format($$ select public.devolver_herramienta(%L, 'ok', null, 'Tec', null, true) $$, :'prest'), '22023', null, 'No se devuelve dos veces');
select is(public.devolver_herramienta(:'asig', 'no_devuelta', 'La perdió', null, null)::text, 'extraviada', 'No devuelta queda extraviada');
select public.cambiar_estado_herramienta(:'taladro', 'disponible', null, (select version from public.herramientas where id = :'taladro'));
select is((select estado::text from public.herramientas where id = :'taladro'), 'disponible', 'Reparada vuelve a estar disponible');
reset role;

select is((select string_agg(tipo || ':' || estado, ',' order by hora_servidor, tipo) from public.herramienta_movimientos where herramienta_id = :'taladro'),
  'devolucion:en_reparacion,entrega:prestada,estado:disponible,extension:prestada', 'Historial completo');
select throws_ok(format($$ delete from public.herramienta_movimientos where herramienta_id = %L $$, :'taladro'), '42501', null, 'El historial no se borra');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.herramientas) + (select count(*)::int from public.asignaciones_herramienta)
          + (select count(*)::int from public.herramienta_movimientos), 0, 'Aislamiento: la empresa B no ve herramientas de A');
reset role;

select * from finish();
rollback;
