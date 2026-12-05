begin;
\ir ../helpers/comunes.psql
select plan(9);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin@a.test') as admin \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin') as emp \gset
reset role;

select pruebas.como(:'admin');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp', 'Palermo') returning id as local \gset
update public.locales set nombre = 'Palermo Soho' where id = :'local';

select is((select version from public.locales where id = :'local'), 2, 'La versión aumenta al modificar');
select is((select actualizado_por from public.locales where id = :'local'), :'admin'::uuid,
  'Se registra quién modificó');
select throws_ok(format($$ update public.locales set nombre = 'X', version = 1 where id = %L $$, :'local'),
  '40001', null, 'Modificar con versión vieja da conflicto');

select results_eq(
  format($$ select accion, datos_despues ->> 'nombre' from public.auditoria
            where tabla = 'locales' and registro_id = %L order by creado_en, accion $$, :'local'),
  $$ values ('INSERT', 'Palermo'), ('UPDATE', 'Palermo Soho') $$,
  'La auditoría registra alta y modificación con sus datos');
select is((select actor_id from public.auditoria where tabla = 'locales' and accion = 'UPDATE' and registro_id = :'local'),
  :'admin'::uuid, 'La auditoría registra el autor');
reset role;

-- Inmutabilidad (incluso para el dueño de la base)
select throws_ok($$ update public.auditoria set tabla = 'x' $$, '42501', null, 'La auditoría no se puede modificar');
select throws_ok($$ delete from public.eventos $$, '42501', null, 'Los eventos no se pueden borrar');
select is((select count(*)::int from public.eventos where tipo = 'empresa.creada' and empresa_id = :'emp'), 1,
  'Crear una empresa emite el evento empresa.creada');

-- Numeración correlativa sin saltos
select results_eq(
  format($$ select privado.siguiente_numero(%L, 'ot') from generate_series(1, 3) $$, :'emp'),
  $$ values (1::bigint), (2::bigint), (3::bigint) $$,
  'Los números de OT son correlativos');

select * from finish();
rollback;
