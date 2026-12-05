begin;
\ir ../helpers/comunes.psql
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.documentos (empresa_id, nombre) values (:'emp_a', 'Habilitación') returning id as doc \gset
select (:'emp_a' || '/documento/' || :'doc' || '/' || gen_random_uuid() || '.pdf') as ruta \gset
select (:'emp_a' || '/documento/' || :'doc' || '/' || gen_random_uuid() || '.pdf') as ruta_sin_subir \gset

-- Subir al bucket y registrar.
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$, :'ruta'), 'Sube el archivo del documento');
select lives_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'documento', %L, %L, 'habilitacion.pdf', 'application/pdf', 1234, repeat('a', 64)) $$, :'emp_a', :'doc', :'ruta'),
  'Registra el archivo subido');
select throws_ok(format($$ insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (%L, 'documento', %L, %L, 'x.pdf', 'application/pdf', 10, repeat('b', 64)) $$, :'emp_a', :'doc', :'ruta_sin_subir'),
  '42501', null, 'No se registra un archivo que no está subido');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_a' || '/documento/' || :'doc' || '/../../x.pdf'), '42501', null, 'Ruta mal formada: no sube');
select throws_ok(format($$ update public.archivos set nombre = 'otro.pdf' where ruta = %L $$, :'ruta'), '42501', null, 'El registro no se cambia');
select is((select count(*)::int from storage.objects where name = :'ruta'), 1, 'El que lo subió lo ve en Storage');
reset role;

-- El técnico (sin documentos.ver) no lo ve.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.archivos), 0, 'Sin permiso de documentos no ve archivos');
select is((select count(*)::int from storage.objects where bucket_id = 'archivos'), 0, 'Sin permiso no lo lee en Storage');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_a' || '/documento/' || :'doc' || '/' || gen_random_uuid() || '.pdf'), '42501', null, 'Sin permiso no sube');
reset role;

-- Otra empresa no ve ni sube.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.archivos), 0, 'Otra empresa no ve el archivo');
select is((select count(*)::int from storage.objects where bucket_id = 'archivos'), 0, 'Otra empresa no lo lee en Storage');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('archivos', %L) $$,
  :'emp_b' || '/documento/' || :'doc' || '/' || gen_random_uuid() || '.pdf'), '42501', null, 'No sube a un documento de otra empresa');
reset role;

select * from finish();
rollback;
