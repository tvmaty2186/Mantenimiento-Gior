begin;
\ir ../helpers/comunes.psql
select plan(10);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('encargado2@a.test') as encargado2 \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado2', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc2 \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo'), (:'m_enc2', :'belgrano');
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora no calienta', null, 'alta', null, null, null, null, null) as ot \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1);
reset role;

-- El encargado sube la foto de su ticket.
select pruebas.como(:'encargado');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'Pierde la canilla') returning id as tk \gset
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.jpg') as ruta_tk \gset
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$, :'ruta_tk'), 'El encargado sube la foto al Storage');
select lives_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'ticket', %L, %L, 'canilla.jpg', 'image/jpeg', 100, repeat('a', 64)) $$, :'emp_a', :'tk', :'ruta_tk'), 'Y la registra en el ticket');
reset role;

-- El encargado de otro local no la ve ni sube.
select pruebas.como(:'encargado2');
set local role authenticated;
select is((select count(*)::int from public.archivos where entidad = 'ticket'), 0, 'Otro local no ve la foto del ticket');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.jpg'), '42501', null, 'Otro local no sube al ticket');
reset role;

-- El técnico asignado sube a la OT; otro técnico no.
select pruebas.como(:'tecnico');
set local role authenticated;
select (:'emp_a' || '/orden/' || :'ot' || '/' || gen_random_uuid() || '.jpg') as ruta_ot \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_ot');
select lives_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'orden', %L, %L, 'freidora.jpg', 'image/jpeg', 100, repeat('b', 64)) $$, :'emp_a', :'ot', :'ruta_ot'), 'El técnico asignado sube a su OT');
reset role;

select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.archivos where entidad = 'orden'), 0, 'Otro técnico no ve la foto de la OT');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_a' || '/orden/' || :'ot' || '/' || gen_random_uuid() || '.jpg'), '42501', null, 'Otro técnico no sube a la OT');
reset role;

-- Administración ve las dos; otra empresa ninguna.
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.archivos where entidad in ('ticket', 'orden')), 2, 'Administración ve las dos fotos');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.archivos where entidad in ('ticket', 'orden')), 0, 'Otra empresa no ve nada');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'orden', %L, %L, 'x.jpg', 'image/jpeg', 100, repeat('c', 64)) $$, :'emp_a', :'ot', :'emp_a' || '/orden/' || :'ot' || '/' || gen_random_uuid() || '.jpg'),
  '42501', null, 'Otra empresa no registra archivos');
reset role;

select * from finish();
rollback;
