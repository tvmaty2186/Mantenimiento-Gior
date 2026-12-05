begin;
\ir ../helpers/comunes.psql
select plan(9);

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
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as local_a \gset
select ('empresa/' || :'emp_a' || '/' || gen_random_uuid() || '.png') as logo_a \gset
select ('local/' || :'local_a' || '/' || gen_random_uuid() || '.jpg') as foto_a \gset

select throws_ok(format($$ update public.empresas set logo_ruta = %L where id = %L $$, :'logo_a', :'emp_a'), '22023', null, 'Sin subir no se guarda');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', %L) $$, :'logo_a'), 'El administrador sube el logo de su empresa');
update public.empresas set logo_ruta = :'logo_a' where id = :'emp_a';
select is((select logo_ruta from public.empresas where id = :'emp_a'), :'logo_a', 'Queda el logo de la empresa');
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', %L) $$, :'foto_a'), 'Sube la imagen del local');
update public.locales set imagen_ruta = :'foto_a' where id = :'local_a';
select is((select imagen_ruta from public.locales where id = :'local_a'), :'foto_a', 'Queda la imagen del local');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', 'sistema/%s.png') $$, gen_random_uuid()),
  '42501', null, 'No sube el logo del sistema');
reset role;

-- Otra empresa no sube ni usa rutas ajenas.
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', 'empresa/%s/%s.png') $$, :'emp_a', gen_random_uuid()),
  '42501', null, 'No sube a la empresa de otro');
select throws_ok(format($$ update public.empresas set logo_ruta = %L where id = %L $$, :'logo_a', :'emp_b'), '23514', null, 'La ruta tiene que ser de su empresa');
reset role;

-- El técnico no cambia la imagen del local.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('marca', 'local/%s/%s.png') $$, :'local_a', gen_random_uuid()),
  '42501', null, 'El técnico no sube imágenes de locales');
reset role;

select * from finish();
rollback;
