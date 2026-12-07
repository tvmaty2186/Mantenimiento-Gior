begin;
\ir ../helpers/comunes.psql
select plan(16);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

-- Sin sesión (pantalla de ingreso) se puede reportar.
select pruebas.como(null);
set local role anon;
select lives_ok($$ select public.reportar_error('panel', 'No se pudo leer la propiedad x de undefined', 'TypeError: x
    at Ingresar (page.tsx:12:3)', '/ingresar', 'abc1234', 'Chrome 140') $$, 'Se reporta sin sesión');
select throws_ok($$ select * from public.errores_grupos $$, '42501', null, 'Sin sesión no se ve nada');
reset role;

-- Con sesión: los iguales (cambian solo números) se juntan en un grupo.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.reportar_error('app', 'Falló la OT 123', 'Error: Falló
    at hacer (ot.tsx:40:1)', '/ot/1', '1.0.0', 'Android 15', :'emp_a');
select public.reportar_error('app', 'Falló la OT 456', 'Error: Falló
    at hacer (ot.tsx:41:9)', '/ot/2', '1.0.0', 'Android 15', :'emp_a');
-- Una empresa que no es suya no queda anotada.
select public.reportar_error('app', 'Otro error distinto', null, null, null, null, :'emp_b');
select is((select count(*)::int from public.errores_grupos), 0, 'El admin de una empresa no ve los errores');
select is((select count(*)::int from public.errores_sistema), 0, 'Ni los errores sueltos');
select throws_ok($$ insert into public.errores_sistema (grupo_id, origen, mensaje) values (gen_random_uuid(), 'app', 'x') $$,
  '42501', null, 'No se escribe directo');
reset role;

select pruebas.como(:'super');
set local role authenticated;
select is((select count(*)::int from public.errores_grupos), 3, 'Tres grupos: ingreso, OT y el otro');
select is((select cantidad from public.errores_grupos where mensaje = 'Falló la OT 123'), 2, 'Los dos de la OT se juntan');
select is((select count(*)::int from public.errores_sistema where empresa_id = :'emp_a'), 2, 'Con la empresa de quien lo reportó');
select is((select empresa_id from public.errores_sistema where mensaje = 'Otro error distinto'), null, 'Sin anotar una empresa ajena');
select lives_ok($$ update public.errores_grupos set estado = 'resuelto', issue_numero = 12 where mensaje = 'Falló la OT 123' $$,
  'El superadmin lo marca resuelto con su issue');
reset role;

-- Si vuelve a pasar, se reabre.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.reportar_error('app', 'Falló la OT 789', 'Error: Falló
    at hacer (ot.tsx:40:1)', null, '1.0.1', null, :'emp_a');
reset role;
select is((select estado from public.errores_grupos where mensaje = 'Falló la OT 123'), 'nuevo', 'Volvió a pasar: queda nuevo otra vez');
select is((select issue_numero from public.errores_grupos where mensaje = 'Falló la OT 123'), 12, 'Con el mismo issue');

-- Inmutables y con tope.
select throws_ok($$ update public.errores_sistema set mensaje = 'x' $$, '42501', null, 'Los errores no se modifican');
select pruebas.como(:'admin_a');
select public.reportar_error('servidor', 'Bucle', null) from generate_series(1, 60);
select is((select count(*)::int from public.errores_sistema where mensaje = 'Bucle'), 26, 'Tope de 30 por minuto por persona');
select pruebas.como(null);
select public.reportar_error('servidor', 'Bucle', null) from generate_series(1, 60);
select is((select count(*)::int from public.errores_sistema where mensaje = 'Bucle'), 50, 'Tope de 50 por hora del mismo error');
select is((select cantidad from public.errores_grupos where mensaje = 'Bucle'), 120, 'Pero el grupo los cuenta todos');

select * from finish();
rollback;
