begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
select ((privado.hoy_ar() + 1) + time '12:00') at time zone 'America/Argentina/Buenos_Aires' as vence \gset
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Heladera sin frío', null, 'media', null, null, :'vence', null, null) as ot_abierta \gset
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Ya cancelada', null, 'media', null, null, :'vence', null, null) as ot_cancelada \gset
select public.asignar_tecnicos_ot(:'ot_abierta', array[:'tecnico']::uuid[], :'tecnico', 1);
insert into public.sitios (empresa_id, nombre, tipos, lat, lng) values (:'emp_a', 'Pañol', '{panol}', -34.64, -58.38) returning id as sitio \gset
insert into public.articulos (empresa_id, codigo, nombre, categoria, reposicion_dias)
  values (:'emp_a', 'GUA-1', 'Guantes de nitrilo', 'epp', 30) returning id as guantes \gset
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico', :'sitio', null,
  jsonb_build_array(jsonb_build_object('articulo_id', :'guantes', 'cantidad', 1))) as ent \gset
select public.entregar_programada(:'ent', 'Tomás', null, true);
select public.cambiar_estado_ot(:'ot_cancelada', 'cancelada', 'Se resolvió sola', 1);
reset role;

-- El cron corre sin usuario; acá la sesión queda con alguien de otra empresa para no excluir al admin como "uno mismo".
select pruebas.como(:'admin_b');
-- Las dos OT vencen mañana; una sigue abierta y la otra está cancelada. Pasado mañana se avisa.

select is(privado.avisar_atrasos(privado.hoy_ar()), 0, 'Antes de vencer no avisa');
select is(privado.avisar_atrasos(privado.hoy_ar() + 2), 1, 'El día siguiente al vencimiento avisa solo la OT abierta');
select is((select count(*)::int from public.notificaciones where tipo = 'ot.vencida' and usuario_id = :'tecnico' and entidad_id = :'ot_abierta'), 1,
  'Al técnico de la OT');
select is((select count(*)::int from public.notificaciones where tipo = 'ot.vencida_gestion' and usuario_id = :'admin_a' and entidad_id = :'ot_abierta'), 1,
  'A quien asigna OT en la empresa');
select is((select count(*)::int from public.notificaciones where entidad_id = :'ot_cancelada'), 0, 'La cancelada no avisa');
select is((select count(*)::int from public.notificaciones where usuario_id = :'admin_b'), 0, 'Otra empresa no recibe nada');

-- A los 30 días toca reponer los guantes.
select is(privado.avisar_atrasos(privado.hoy_ar() + 30), 1, 'El día de reposición avisa el EPP');
select is((select count(*)::int from public.notificaciones where tipo = 'epp.reponer' and usuario_id = :'tecnico'), 1, 'Al técnico');
select is((select count(*)::int from public.notificaciones where tipo = 'epp.reponer_panol' and usuario_id = :'panol'), 1, 'Al pañol');

select * from finish();
rollback;
