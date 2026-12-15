begin;
\ir ../helpers/comunes.psql
select plan(9);

-- Ingreso con nombre de usuario: el mail sale solo con la contraseña correcta (revisión 15/12).
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
insert into auth.users (email, raw_user_meta_data, encrypted_password)
values ('juana@a.test', '{"nombre": "Juana", "apellido": "Pérez"}', extensions.crypt('secreta-1', extensions.gen_salt('bf')))
returning id as juana \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'juana', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select nombre_usuario as usuario from public.usuarios where id = :'juana' \gset

set local role anon;
select is(public.ingresar_con_usuario(:'usuario', 'otra'), null, 'Con la contraseña equivocada no devuelve el mail');
select is(public.ingresar_con_usuario(:'usuario', 'secreta-1'), 'juana@a.test', 'Con la contraseña correcta devuelve el mail');
select is(public.ingresar_con_usuario('nadie-existe', 'secreta-1'), null, 'Un usuario que no existe no devuelve nada');
select throws_ok($$ select public.email_para_ingresar('x') $$, '42883', null, 'La función vieja que mostraba el mail ya no existe');
select throws_ok($$ select count(*) from privado.intentos_ingreso $$, '42501', null, 'Los intentos no se pueden leer');

-- Cinco intentos fallidos bloquean el usuario por 15 minutos, aunque la contraseña sea correcta.
select public.ingresar_con_usuario(:'usuario', 'mal') from generate_series(1, 5);
select throws_ok(format($$ select public.ingresar_con_usuario(%L, 'secreta-1') $$, :'usuario'),
  '53400', 'Demasiados intentos. Esperá 15 minutos y probá de nuevo.', 'Después de 5 fallas corta');
reset role;
update privado.intentos_ingreso set creado_en = now() - interval '16 minutes';
set local role anon;
select is(public.ingresar_con_usuario(:'usuario', 'secreta-1'), 'juana@a.test', 'Pasados 15 minutos vuelve a entrar');
reset role;
select is((select count(*)::int from privado.intentos_ingreso where usuario = :'usuario'), 0, 'Al entrar bien se borran sus fallas');

-- Muchas fallas desde la misma IP cortan aunque cambie el usuario.
set local request.headers = '{"x-forwarded-for": "203.0.113.7, 10.0.0.1"}';
set local role anon;
select public.ingresar_con_usuario('u' || g, 'mal') from generate_series(1, 30) g;
select throws_ok($$ select public.ingresar_con_usuario('otro', 'mal') $$, '53400', null, 'Después de 30 fallas desde una IP corta');
reset role;

select * from finish();
rollback;
