begin;
\ir ../helpers/comunes.psql
select plan(6);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Grupo A', :'admin_a') as emp_a \gset
select public.crear_empresa('Grupo B', :'admin_b') as emp_b \gset
reset role;

select ok(privado.cuit_valido('30714303178'), 'CUIT con dígito verificador correcto');
select ok(not privado.cuit_valido('30714303179'), 'CUIT con dígito verificador mal');

select pruebas.como(:'admin_a');
set local role authenticated;
select lives_ok(format($$ insert into public.locales (empresa_id, nombre, marca, localidad, razon_social, cuit)
  values (%L, 'Kentucky Caseros', 'Kentucky', 'Tres de Febrero', 'Piandisetta SA', '30714303178') $$, :'emp_a'),
  'Un local guarda marca, localidad, razón social y CUIT');
select throws_ok(format($$ insert into public.locales (empresa_id, nombre, cuit) values (%L, 'X', '30-71430317-8') $$, :'emp_a'),
  '23514', null, 'El CUIT se guarda solo con números');
select throws_ok(format($$ insert into public.locales (empresa_id, nombre, cuit) values (%L, 'X', '30714303179') $$, :'emp_a'),
  '23514', null, 'Un CUIT inválido no se guarda');
reset role;

-- Aislamiento: el otro grupo no ve la razón social de este.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.locales where razon_social = 'Piandisetta SA'), 0, 'Otra empresa no ve los locales ni sus sociedades');
reset role;

select * from finish();
rollback;
