begin;
\ir ../helpers/comunes.psql
select plan(16);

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
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Refrigeración') returning id as area \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as local \gset
select public.guardar_perfil_tecnico(:'emp_a', :'tecnico', array[:'area']::uuid[], array[:'local']::uuid[]);
reset role;
update public.usuarios set nombre = 'Juan', apellido = 'Pérez' where id = :'tecnico';

select :'emp_a' || '/' || :'tecnico' || '/' || gen_random_uuid() || '.jpg' as ruta \gset
select :'emp_a' || '/' || :'tecnico2' || '/' || gen_random_uuid() || '.jpg' as ajena \gset
select :'emp_b' || '/' || :'tecnico' || '/' || gen_random_uuid() || '.jpg' as otra_emp \gset

-- El técnico ve su perfil completo.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((public.mi_perfil(:'emp_a') ->> 'nombre'), 'Juan', 'Ve su nombre');
select is((public.mi_perfil(:'emp_a') ->> 'rol'), 'Técnico', 'Ve su rol');
select is((public.mi_perfil(:'emp_a') -> 'especialidades'), '["Refrigeración"]'::jsonb, 'Ve sus especialidades');
select is((public.mi_perfil(:'emp_a') -> 'locales'), '["Palermo"]'::jsonb, 'Ve sus locales');
select is(public.mi_perfil(:'emp_b'), null, 'No ve un perfil en otra empresa');

-- Sube su foto (solo en su carpeta).
select lives_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-perfil', %L) $$, :'ruta'), 'Sube su foto');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-perfil', %L) $$, :'ajena'),
  '42501', null, 'No sube la foto de otro');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('fotos-perfil', %L) $$, :'otra_emp'),
  '42501', null, 'No sube en una empresa donde no está');
select isnt(public.guardar_foto_perfil(:'emp_a', :'ruta', repeat('a', 64)), null, 'Registra la foto');
select is((public.mi_perfil(:'emp_a') ->> 'foto'), :'ruta', 'La foto vigente es la última');
select throws_ok(format($$ select public.guardar_foto_perfil(%L, %L, %L) $$, :'emp_a', :'ajena', repeat('a', 64)),
  '42501', 'No podés cargar esa foto.', 'No registra la foto de otro');
select throws_ok($$ delete from public.fotos_perfil $$, '42501', null, 'Las fotos no se borran (quedan como historial)');
reset role;

-- Aislamiento: el otro técnico no ve la foto; el admin de A sí; el de B no.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.fotos_perfil), 0, 'Otro técnico no ve la foto');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.fotos_perfil), 0, 'Otra empresa no ve la foto');
reset role;

-- Verificación del QR sin sesión: dice si está vigente.
select credencial as codigo from public.membresias where usuario_id = :'tecnico' and empresa_id = :'emp_a' \gset
set local role anon;
select is((select vigente from public.verificar_credencial(:'codigo')), true, 'La credencial se verifica sin sesión');
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
update public.membresias set activo = false where usuario_id = :'tecnico' and empresa_id = :'emp_a';
reset role;
set local role anon;
select is((select vigente from public.verificar_credencial(:'codigo')), false, 'Dado de baja: no vigente');
reset role;

select * from finish();
rollback;
