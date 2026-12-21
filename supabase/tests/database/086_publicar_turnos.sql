begin;
\ir ../helpers/comunes.psql
select plan(18);

-- ADR 147: el coordinador arma los turnos en borrador; el técnico los ve cuando se publican y le llega un aviso.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'tec1', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select id as manana from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'M' \gset
select id as franco from public.fichas_turno where empresa_id = :'emp_a' and sigla = 'F' \gset
select nombre as nombre_manana from public.fichas_turno where id = :'manana' \gset

-- El coordinador (acá, el administrador) arma la semana.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.asignar_ficha_turno(:'emp_a', :'tec1', privado.hoy_ar() + 1, :'manana');
select public.asignar_ficha_turno(:'emp_a', :'tec1', privado.hoy_ar() + 2, :'franco');
select public.asignar_ficha_turno(:'emp_a', :'tec2', privado.hoy_ar() + 1, :'manana');
select is((public.turnos_por_publicar(:'emp_a') ->> 'cambios')::int, 3, 'Hay 3 turnos sin publicar');
select is((public.turnos_por_publicar(:'emp_a') ->> 'personas')::int, 2, 'De 2 personas');
reset role;

-- Antes de publicar, el técnico no ve nada.
select pruebas.como(:'tec1');
set local role authenticated;
select is((select count(*)::int from public.turnos), 0, 'El técnico no ve el borrador');
select is((select count(*)::int from public.mis_turnos(:'emp_a', privado.hoy_ar(), privado.hoy_ar() + 7)), 0,
  'En la app no aparecen turnos sin publicar');
select throws_ok(format($$ select public.publicar_turnos(%L) $$, :'emp_a'), '42501', null, 'El técnico no publica');
select throws_ok(format($$ select public.turnos_por_publicar(%L) $$, :'emp_a'), '42501', null,
  'El técnico no ve lo que falta publicar');
reset role;

-- Se publica.
select pruebas.como(:'admin_a');
set local role authenticated;
select is((public.publicar_turnos(:'emp_a') ->> 'cambios')::int, 3, 'Publicar copia los 3 turnos');
select is((public.turnos_por_publicar(:'emp_a') ->> 'cambios')::int, 0, 'No queda nada por publicar');
reset role;

select is((select titulo from public.notificaciones where usuario_id = :'tec1' and tipo = 'turnos.publicados'),
  'Ya están tus turnos', 'Al técnico le llega un aviso la primera vez');
select ok((select cuerpo from public.notificaciones where usuario_id = :'tec1' and tipo = 'turnos.publicados')
  like '%' || :'nombre_manana' || '%Franco%', 'El aviso dice los días y los turnos');

select pruebas.como(:'tec1');
set local role authenticated;
select is((select count(*)::int from public.mis_turnos(:'emp_a', privado.hoy_ar(), privado.hoy_ar() + 7)), 2,
  'Publicado, el técnico ve sus 2 turnos en la app');
select is((select count(*)::int from public.turnos_visibles(:'emp_a', now() - interval '1 day', now() + interval '8 days')), 2,
  'En el panel el técnico ve lo publicado, solo lo suyo');
reset role;

-- Un cambio: solo se avisa a quien cambió, y recién al publicar.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.asignar_ficha_turno(:'emp_a', :'tec1', privado.hoy_ar() + 2, :'manana');
reset role;
select pruebas.como(:'tec1');
set local role authenticated;
select is((select nombre from public.mis_turnos(:'emp_a', privado.hoy_ar() + 2, privado.hoy_ar() + 2)), 'Franco',
  'Hasta que se publica, el técnico sigue viendo lo anterior');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select is((public.publicar_turnos(:'emp_a') ->> 'personas')::int, 1, 'Al publicar cambia una sola persona');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec1' and tipo = 'turnos.publicados'
             and titulo = 'Cambiaron tus turnos' and cuerpo like '%' || :'nombre_manana' || '%'), 1,
  'Al técnico le avisan que cambió su turno');
select is((select count(*)::int from public.notificaciones where usuario_id = :'tec2' and tipo = 'turnos.publicados'), 1,
  'Al compañero sin cambios no le llega otro aviso');

-- Aislamiento.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.turnos_publicados), 0, 'La empresa B no ve los turnos publicados de la A');
select throws_ok(format($$ select public.publicar_turnos(%L) $$, :'emp_a'), '42501', null, 'No publica en otra empresa');
reset role;

select * from finish();
rollback;
