begin;
\ir ../helpers/comunes.psql
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.64, -58.38) returning id as panol \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, reposicion_dias)
  values (:'emp_a', 'BOT-1', 'Botines de seguridad', 'epp', 180) returning id as botines \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria) values (:'emp_a', 'REP-1', 'Fusible', 'repuesto') returning id as fusible \gset
select throws_ok(
  format($$ insert into public.articulos (empresa_id, codigo, nombre, categoria, reposicion_dias) values (%L, 'X-1', 'X', 'epp', 0) $$, :'emp_a'),
  '23514', null, 'La reposición es de 1 día en adelante');

-- Dos entregas de botines al técnico (la última manda), una de ropa sin artículo y un repuesto (no cuenta).
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico', :'panol', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 1))) as e1 \gset
select public.entregar_programada(:'e1', 'Tomás', null, true);
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico', :'panol', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 1),
                    jsonb_build_object('descripcion', 'Remera', 'categoria', 'ropa', 'cantidad', 2),
                    jsonb_build_object('articulo_id', :'fusible', 'cantidad', 3))) as e2 \gset
select public.entregar_programada(:'e2', 'Tomás', null, true);
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico2', :'panol', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'botines', 'cantidad', 1))) as e3 \gset
select public.entregar_programada(:'e3', 'Ana', null, true);

select is((select count(*)::int from public.epp_tecnicos(:'emp_a')), 3, 'Administración ve el EPP y la ropa de todos, sin repuestos');
select is((select count(*)::int from public.epp_tecnicos(:'emp_a', :'tecnico')), 2, 'Filtra por técnico: botines y remera');
select is((select reponer_el from public.epp_tecnicos(:'emp_a', :'tecnico') where articulo_id = :'botines'),
  (now() at time zone 'America/Argentina/Buenos_Aires')::date + 180, 'Los botines se reponen 180 días después de la última entrega');
select is((select descripcion from public.epp_tecnicos(:'emp_a', :'tecnico') where articulo_id = :'botines'), 'Botines de seguridad',
  'Los artículos del catálogo se muestran con su nombre');
select is((select reponer_el from public.epp_tecnicos(:'emp_a', :'tecnico') where descripcion = 'Remera'), null::date,
  'Sin artículo no hay fecha de reposición');
reset role;

-- El técnico ve solo lo suyo.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.epp_tecnicos(:'emp_a')), 2, 'El técnico ve solo su EPP y ropa');
select is((select count(*)::int from public.epp_tecnicos(:'emp_a', :'tecnico2')), 0, 'No ve el de otro técnico');
reset role;

-- Otra empresa no ve nada.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.epp_tecnicos(:'emp_a')), 0, 'Otra empresa no ve el EPP');
reset role;

-- Anónimo no puede llamarla.
set local role anon;
select throws_ok(format($$ select * from public.epp_tecnicos(%L) $$, :'emp_a'), '42501', null, 'Sin sesión no se puede consultar');
reset role;

-- Cambiar la reposición del artículo queda en la auditoría.
select pruebas.como(:'admin_a');
set local role authenticated;
update public.articulos set reposicion_dias = 90 where id = :'botines';
select is((select reponer_el from public.epp_tecnicos(:'emp_a', :'tecnico2')),
  (now() at time zone 'America/Argentina/Buenos_Aires')::date + 90, 'La fecha sigue al cambio del artículo');
reset role;
select ok(exists (select 1 from public.auditoria where tabla = 'articulos' and registro_id = :'botines'::uuid and accion = 'UPDATE'),
  'El cambio de reposición queda auditado');

select * from finish();
rollback;
