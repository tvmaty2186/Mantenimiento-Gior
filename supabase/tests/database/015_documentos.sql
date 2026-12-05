begin;
\ir ../helpers/comunes.psql
select plan(12);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.equipos (empresa_id, local_id, nombre) values (:'emp_a', :'belgrano', 'Caldera') returning id as caldera \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');

insert into public.documentos (empresa_id, nombre, categoria, vence_en)
  values (:'emp_a', 'Seguro de la empresa', 'seguro', current_date + 200) returning id as seguro \gset
insert into public.documentos (empresa_id, local_id, nombre, categoria, vence_en)
  values (:'emp_a', :'palermo', 'Habilitación Palermo', 'habilitacion', current_date + 10) returning id as hab_pal \gset
insert into public.documentos (empresa_id, equipo_id, nombre, categoria, vence_en)
  values (:'emp_a', :'caldera', 'Certificado de caldera', 'certificado', current_date - 5) returning id as cert, local_id as cert_local \gset
select is(:'cert_local'::uuid, :'belgrano'::uuid, 'Un documento de equipo queda en el local del equipo');
select throws_ok(
  format($$ insert into public.documentos (empresa_id, nombre, enlace) values (%L, 'X', 'http://inseguro.test') $$, :'emp_a'),
  '23514', null, 'El enlace tiene que ser https');
select throws_ok(
  format($$ insert into public.documentos (empresa_id, nombre, emitido_en, vence_en) values (%L, 'X', '2027-02-01', '2027-01-01') $$, :'emp_a'),
  '23514', null, 'No puede vencer antes de emitirse');
select lives_ok(
  format($$ update public.documentos set vence_en = current_date + 365, version = 1 where id = %L $$, :'cert'),
  'El administrador renueva el vencimiento');
select is((select count(*)::int from public.auditoria where tabla = 'documentos'), 4, 'Cada cambio queda en la auditoría');
reset role;

-- Los de otra empresa no se pueden mezclar.
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(
  format($$ insert into public.documentos (empresa_id, local_id, nombre) values (%L, %L, 'X') $$, :'emp_b', :'palermo'),
  '23514', null, 'No se cuelga un documento de un local de otra empresa');
select is((select count(*)::int from public.documentos), 0, 'La empresa B no ve documentos de la A');
select throws_ok(
  format($$ insert into public.documentos (empresa_id, nombre) values (%L, 'X') $$, :'emp_a'),
  '42501', null, 'Ni carga documentos en la A');
reset role;

-- El encargado ve solo los de su local.
select pruebas.como(:'encargado');
set local role authenticated;
select results_eq($$ select nombre from public.documentos order by nombre $$, $$ values ('Habilitación Palermo') $$,
  'El encargado ve solo los documentos de su local');
select throws_ok(
  format($$ insert into public.documentos (empresa_id, local_id, nombre) values (%L, %L, 'X') $$, :'emp_a', :'palermo'),
  '42501', null, 'Y no carga documentos sin permiso');
reset role;

-- El técnico no tiene documentos.ver.
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select count(*)::int from public.documentos), 0, 'El técnico no ve documentos');
select is((select count(*)::int from public.documentos where id = :'hab_pal'), 0, 'Ni buscándolos por id');
reset role;

select * from finish();
rollback;
