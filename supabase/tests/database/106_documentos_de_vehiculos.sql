begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 174: papeles de los vehículos en Documentos. Los ve el técnico que lo tiene, y solo mientras lo tiene.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.crear_usuario('pedro@a.test') as pedro \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')), (:'pedro', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.vehiculos (empresa_id, nombre) values (:'emp_a', 'Kangoo 1') returning id as k1 \gset
insert into public.vehiculos (empresa_id, nombre) values (:'emp_a', 'Partner 2') returning id as p2 \gset
insert into public.documentos (empresa_id, vehiculo_id, nombre, categoria) values (:'emp_a', :'k1', 'Cédula verde', 'cedula_verde') returning id as cedula \gset
insert into public.documentos (empresa_id, vehiculo_id, nombre, categoria, vence_en) values (:'emp_a', :'k1', 'Seguro', 'seguro', current_date) returning id as seguro \gset
insert into public.documentos (empresa_id, vehiculo_id, nombre, activo) values (:'emp_a', :'k1', 'Póliza vieja', false);
insert into public.documentos (empresa_id, vehiculo_id, nombre) values (:'emp_a', :'p2', 'Cédula de la Partner') returning id as otra \gset
insert into public.documentos (empresa_id, nombre) values (:'emp_a', 'Contrato de la empresa');
select throws_ok(format($$ insert into public.documentos (empresa_id, vehiculo_id, local_id, nombre) values (%L, %L, %L, 'X') $$, :'emp_a', :'k1', :'palermo'),
  '23514', null, 'Es de un vehículo o de un local, no de los dos');
reset role;
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256, subido_por)
values (:'emp_a', 'documento', :'cedula', format('%s/documento/%s/%s.jpg', :'emp_a', :'cedula', gen_random_uuid()), 'cedula.jpg', 'image/jpeg', 10, repeat('a', 64), :'admin_a'),
       (:'emp_a', 'documento', :'otra', format('%s/documento/%s/%s.jpg', :'emp_a', :'otra', gen_random_uuid()), 'otra.jpg', 'image/jpeg', 10, repeat('b', 64), :'admin_a');

select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ insert into public.documentos (empresa_id, vehiculo_id, nombre) values (%L, %L, 'X') $$, :'emp_b', :'k1'),
  '23514', null, 'No se cuelga de un vehículo de otra empresa');
select is((select count(*)::int from public.documentos), 0, 'La empresa B no ve los de la A');
reset role;

-- Sin el vehículo no ve nada, ni aunque se lo estén por entregar.
select pruebas.como(:'admin_a');
set local role authenticated;
select lives_ok(format($$ select public.entregar_vehiculo(%L, %L, %L) $$, :'emp_a', :'k1', :'juan'), 'Se lo dan a Juan');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.documentos), 0, 'Antes de recibirlo no ve los papeles');
select lives_ok(format($$ select public.recibir_vehiculo(%L, %L, 1000, true, true, true, true, true, null) $$, :'emp_a', :'k1'), 'Juan lo recibe');
select results_eq($$ select nombre from public.documentos order by nombre $$, $$ values ('Cédula verde'), ('Seguro') $$,
  'Ve los papeles en uso de su vehículo y ninguno más');
select results_eq($$ select nombre from public.archivos $$, $$ values ('cedula.jpg') $$, 'Y sus archivos');
select throws_ok(format($$ insert into public.documentos (empresa_id, vehiculo_id, nombre) values (%L, %L, 'X') $$, :'emp_a', :'k1'), '42501', null, 'No carga documentos');
update public.documentos set nombre = 'Cambiado' where id = :'cedula';
reset role;
select is((select nombre from public.documentos where id = :'cedula'), 'Cédula verde', 'Ni los cambia');

-- Lo toma Pedro: pasa a verlos él y Juan deja de verlos.
select pruebas.como(:'pedro');
set local role authenticated;
select is((select count(*)::int from public.documentos), 0, 'Pedro todavía no los ve');
select public.recibir_vehiculo(:'emp_a', :'k1', 1010, true, true, true, true, true, null);
select is((select count(*)::int from public.documentos), 2, 'Al tomarlo, los ve');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.documentos), 0, 'Juan ya no');
select is((select count(*)::int from public.archivos), 0, 'Ni los archivos');
reset role;

-- El aviso dice de qué vehículo es.
select privado.avisar_vencimientos(current_date);
select ok(exists (select 1 from public.notificaciones where titulo = 'Vence hoy: Seguro · Kangoo 1'), 'El aviso dice de qué vehículo es');

select * from finish();
rollback;
