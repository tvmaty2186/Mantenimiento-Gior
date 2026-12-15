begin;
\ir ../helpers/comunes.psql
select plan(18);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset

-- Cuenta creada por la invitación con nombre, apellido y teléfono.
insert into auth.users (email, raw_user_meta_data)
values ('maria@a.test', '{"nombre": "María", "apellido": "Gómez", "telefono": "1155550000"}') returning id as tecnico \gset
insert into auth.users (email, raw_user_meta_data)
values ('mario@a.test', '{"nombre": "Mario", "apellido": "Gómez"}') returning id as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select is((select nombre_usuario from public.usuarios where id = :'tecnico'), 'mgomez', 'Usuario: primera letra del nombre y el apellido, sin tildes');
select is((select nombre_usuario from public.usuarios where id = :'tecnico2'), 'mgomez2', 'Si ya existe, le agrega un número');
select is((select telefono from public.usuarios where id = :'tecnico'), '1155550000', 'El teléfono de la invitación queda en la cuenta');
update auth.users set encrypted_password = extensions.crypt('clave-maria', extensions.gen_salt('bf')) where id = :'tecnico';
select is(public.ingresar_con_usuario('MGomez', 'clave-maria'), 'maria@a.test', 'Se entra con el nombre de usuario (sin importar mayúsculas)');
select is(public.ingresar_con_usuario('nadie', 'clave-maria'), null, 'Un usuario que no existe no devuelve nada');

-- La persona completa su legajo.
select pruebas.como(:'tecnico');
set local role authenticated;
select is(public.guardar_legajo(:'emp_a', :'tecnico',
  '{"nombre": "María", "apellido": "Gómez", "telefono": "1155550000", "nombre_usuario": "mgomez",
    "dni": "30.123.456", "talle_remera": "M", "talle_calzado": "38", "sector": "Mantenimiento"}', 0), 2,
  'La persona completa su legajo');
select is((public.legajo(:'emp_a', :'tecnico') ->> 'talle_remera'), 'M', 'Guarda los talles');
select ok(not (public.legajo(:'emp_a', :'tecnico') ? 'dni'), 'No guarda datos personales que no se piden (DNI)');
select throws_ok(format($$ select public.guardar_legajo(%L, %L, '{"nombre": "María", "nombre_usuario": "mgomez2"}', 2) $$, :'emp_a', :'tecnico'),
  '22023', 'Ese nombre de usuario ya lo usa otra persona.', 'No toma un nombre de usuario ajeno');
select throws_ok(format($$ select public.guardar_legajo(%L, %L, '{"nombre": "María", "nombre_usuario": "mgomez"}', 0) $$, :'emp_a', :'tecnico'),
  '40001', null, 'Versión vieja: avisa que otra persona lo cambió');
select throws_ok(format($$ select public.guardar_legajo(%L, %L, '{"nombre": "Mario", "nombre_usuario": "mgomez2"}', 0) $$, :'emp_a', :'tecnico2'),
  '42501', null, 'Un técnico no cambia el legajo de otro');
select throws_ok(format($$ select public.legajo(%L, %L) $$, :'emp_a', :'tecnico2'), '42501', null, 'Ni lo ve');
select is((select count(*)::int from public.legajos), 1, 'Por RLS ve solo su propio legajo');
reset role;

-- El administrador de la empresa lo completa y lo cambia.
select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.guardar_legajo(:'emp_a', :'tecnico',
  '{"nombre": "María", "apellido": "Gómez", "nombre_usuario": "mariag", "sector": "Mantenimiento", "vehiculo": "AB123CD Kangoo"}', 2), 3,
  'El administrador cambia el legajo y el nombre de usuario');
select is(public.ingresar_con_usuario('mariag', 'clave-maria'), 'maria@a.test', 'Entra con el nombre de usuario nuevo');
select is((select array_agg(s) from public.sectores_legajo(:'emp_a') s), array['Mantenimiento'], 'Los sectores usados se sugieren');
reset role;

-- Aislamiento entre empresas.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.legajos), 0, 'Otra empresa no ve los legajos');
select throws_ok(format($$ select public.guardar_legajo(%L, %L, '{"nombre": "X", "nombre_usuario": "xxx"}', 3) $$, :'emp_a', :'tecnico'),
  '42501', null, 'Ni los cambia');
reset role;

select * from finish();
rollback;
