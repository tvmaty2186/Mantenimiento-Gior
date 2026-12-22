begin;
\ir ../helpers/comunes.psql
select plan(7);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora no calienta', null, 'alta', null, null, null, null, null) as ot \gset
reset role;

-- ADR 153: los videos están apagados por ahora; el bucket vuelve a 4 MB y sin video/*. Los registros que ya hay
-- (y estas reglas de public.archivos) siguen, para cuando se vuelvan a prender.
select is((select file_size_limit from storage.buckets where id = 'archivos'), 4194304::bigint, 'Videos apagados: el bucket acepta hasta 4 MB');
select ok((select not ('video/mp4' = any (allowed_mime_types) or 'video/quicktime' = any (allowed_mime_types) or 'video/webm' = any (allowed_mime_types))
  from storage.buckets where id = 'archivos'), 'Videos apagados: el bucket no acepta MP4, MOV ni WebM');

-- El encargado sube un video de 20 MB a su pedido.
select pruebas.como(:'encargado');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'Pierde la canilla') returning id as tk \gset
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.mp4') as ruta_v \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_v');
select lives_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'ticket', %L, %L, 'canilla.mp4', 'video/mp4', 20971520, repeat('a', 64)) $$, :'emp_a', :'tk', :'ruta_v'),
  'El encargado registra un video de 20 MB en su pedido (extensión mp4)');

-- Más de 30 MB, no.
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.mov') as ruta_g \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_g');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'ticket', %L, %L, 'largo.mov', 'video/quicktime', 31457281, repeat('b', 64)) $$, :'emp_a', :'tk', :'ruta_g'),
  '23514', null, 'Un video de más de 30 MB no se registra');

-- Una foto sigue con el límite de 4 MB.
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.jpg') as ruta_f \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_f');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'ticket', %L, %L, 'grande.jpg', 'image/jpeg', 4194305, repeat('c', 64)) $$, :'emp_a', :'tk', :'ruta_f'),
  '23514', null, 'Una foto de más de 4 MB no se registra');
reset role;

-- Videos solo en pedidos: en una OT no.
select pruebas.como(:'admin_a');
set local role authenticated;
select (:'emp_a' || '/orden/' || :'ot' || '/' || gen_random_uuid() || '.mp4') as ruta_ot \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_ot');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'orden', %L, %L, 'ot.mp4', 'video/mp4', 1000, repeat('d', 64)) $$, :'emp_a', :'ot', :'ruta_ot'),
  '23514', null, 'Los videos van solo en pedidos');
select is((select count(*)::int from public.archivos where tipo_mime like 'video/%'), 1, 'Administración ve el video del pedido');
reset role;

select * from finish();
rollback;
