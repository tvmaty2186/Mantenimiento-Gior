begin;
\ir ../helpers/comunes.psql
select plan(28);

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
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as dep \gset
insert into public.articulos (empresa_id, codigo, nombre) values (:'emp_a', 'BUR-01', 'Burlete') returning id as art \gset
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (:'emp_a', 'TAL-01', 'Taladro', :'dep') returning id as taladro \gset
select is((select foto_archivo_id from public.articulos where id = :'art'), null, 'La foto es opcional');

-- Artículo: la sube quien administra y queda como su foto.
select (:'emp_a' || '/articulo/' || :'art' || '/' || gen_random_uuid() || '.jpg') as ruta \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'articulo', :'art', :'ruta', 'burlete.jpg', 'image/jpeg', 100, repeat('a', 64)) returning id as foto_art \gset
select is((select foto_archivo_id from public.articulos where id = :'art'), :'foto_art'::uuid, 'Subirla la deja como foto del artículo');
select (:'emp_a' || '/articulo/' || :'art' || '/' || gen_random_uuid() || '.pdf') as ruta_pdf \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_pdf');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'articulo', %L, %L, 'x.pdf', 'application/pdf', 100, repeat('a', 64)) $$, :'emp_a', :'art', :'ruta_pdf'),
  '23514', null, 'Solo imágenes');
select throws_ok(format($$ update public.articulos set foto_archivo_id = null where id = %L $$, :'art'), '42501', null, 'La foto no se cambia a mano');
reset role;

-- El técnico la ve al pedir, pero no la sube ni la quita.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select foto_archivo_id from public.catalogo_solicitudes(:'emp_a') where id = :'art'), :'foto_art'::uuid, 'El catálogo para pedir trae la foto');
select is((select count(*)::int from public.archivos where id = :'foto_art'), 1, 'El técnico ve la foto del artículo');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_a' || '/articulo/' || :'art' || '/' || gen_random_uuid() || '.jpg'), '42501', null, 'El técnico no sube fotos de artículos');
select throws_ok(format($$ select public.quitar_foto('articulo', %L) $$, :'art'), '42501', null, 'Ni la quita');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.archivos where id = :'foto_art'), 0, 'Otra empresa no la ve');
select throws_ok(format($$ select public.quitar_foto('articulo', %L) $$, :'art'), '42501', null, 'Otra empresa no la quita');
select is((select count(*)::int from public.catalogo_solicitudes(:'emp_a')), 0, 'Ni ve el catálogo');
reset role;

-- Herramienta: la foto de la auditoría pasa a ser su foto.
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_herramienta(:'taladro', :'tecnico', 'asignacion', null, null, null, null);
select public.crear_auditoria(:'emp_a', array[:'tecnico']::uuid[], now() + interval '2 days', null) as aud \gset
reset role;
select i.id as item from public.auditoria_items i join public.auditoria_respuestas r on r.id = i.respuesta_id
 where r.auditoria_id = :'aud' and i.herramienta_id = :'taladro' \gset
select pruebas.como(:'tecnico');
set local role authenticated;
select (:'emp_a' || '/auditoria_item/' || :'item' || '/' || gen_random_uuid() || '.jpg') as ruta_aud \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_aud');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'auditoria_item', :'item', :'ruta_aud', 'taladro.jpg', 'image/jpeg', 100, repeat('b', 64)) returning id as foto_aud \gset
select is((select foto_archivo_id from public.herramientas where id = :'taladro'), null, 'Subida y sin responder, todavía no');
select public.responder_item_auditoria(:'item', 'bien', 'la_tengo', null, :'foto_aud', null, null, 1);
select is((select foto_archivo_id from public.herramientas where id = :'taladro'), :'foto_aud'::uuid, 'La foto de la auditoría es la de la herramienta');
select throws_ok(format($$ select public.quitar_foto('herramienta', %L) $$, :'taladro'), '42501', null, 'El técnico no la quita');
reset role;
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.archivos where id = :'foto_aud'), 0, 'Quien no ve la herramienta no ve su foto');
reset role;

-- El técnico al que le pasan la herramienta ve la foto aunque la auditoría sea de otro.
insert into public.asignaciones_herramienta (empresa_id, herramienta_id, tecnico_id, modalidad, entregada_por, entregada_en, devuelta_en, estado_devolucion)
  select empresa_id, herramienta_id, :'tecnico2', modalidad, entregada_por, now() - interval '9 days', now() - interval '8 days', 'ok'
  from public.asignaciones_herramienta where herramienta_id = :'taladro' limit 1;
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.archivos where id = :'foto_aud'), 1, 'Quien tuvo la herramienta ve su foto');
select is((select count(*)::int from public.auditoria_items where id = :'item'), 0, 'Pero no la auditoría del otro');
reset role;

-- El pañol carga otra: gana la última. Al quitarla vuelve la de la auditoría.
select pruebas.como(:'panol');
set local role authenticated;
select (:'emp_a' || '/herramienta/' || :'taladro' || '/' || gen_random_uuid() || '.jpg') as ruta_her \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta_her');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'herramienta', :'taladro', :'ruta_her', 'nueva.jpg', 'image/jpeg', 100, repeat('c', 64)) returning id as foto_her \gset
select is((select foto_archivo_id from public.herramientas where id = :'taladro'), :'foto_her'::uuid, 'Gana la última cargada');
select public.quitar_foto('herramienta', :'taladro');
select is((select foto_archivo_id from public.herramientas where id = :'taladro'), :'foto_aud'::uuid, 'Al quitarla vuelve la de la auditoría');
select is((select count(*)::int from public.archivos where id = :'foto_her'), 0, 'La cargada en el panel se borra');
select public.quitar_foto('herramienta', :'taladro');
select is((select foto_archivo_id from public.herramientas where id = :'taladro'), null, 'Quitar la de la auditoría la deja sin foto');
select is((select foto_archivo_id from public.auditoria_items where id = :'item'), :'foto_aud'::uuid, 'La auditoría conserva su foto');
select is((select count(*)::int from public.archivos where id = :'foto_aud'), 1, 'Y el archivo no se borra');
select throws_ok(format($$ select public.quitar_foto('ticket', %L) $$, :'taladro'), '22023', null, 'Solo artículos y herramientas');
reset role;

-- Quitar la del artículo y eliminarlo con fotos.
select pruebas.como(:'admin_a');
set local role authenticated;
select public.quitar_foto('articulo', :'art');
select is((select foto_archivo_id from public.articulos where id = :'art'), null, 'El artículo queda sin foto');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'articulo', :'art', :'ruta', 'burlete.jpg', 'image/jpeg', 100, repeat('a', 64));
select lives_ok(format($$ select public.eliminar_sin_uso('articulo', %L) $$, :'art'), 'Con foto y sin uso se puede eliminar');
reset role;
select is((select count(*)::int from public.archivos where entidad = 'articulo'), 0, 'Se van sus fotos');
select is(has_function_privilege('anon', 'public.quitar_foto(text, uuid)', 'execute'), false, 'Sin sesión no se quita nada');

select * from finish();
rollback;
