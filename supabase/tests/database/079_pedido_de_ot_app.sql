begin;
\ir ../helpers/comunes.psql
select plan(8);

-- ADR 137: el técnico ve en la app lo que mandó el local para su OT.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('tec@a.test') as tec \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

-- El local reporta con un video.
select pruebas.como(:'enc');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo, sintomas, peligros, contacto_nombre, contacto_telefono)
  values (:'emp_a', :'palermo', 'Cámara – No enfría', array['no_enfria'], array['agua_electricidad'], 'Ana', '11 4567-8901')
  returning id as tk \gset
select (:'emp_a' || '/ticket/' || :'tk' || '/' || gen_random_uuid() || '.mp4') as ruta \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'ticket', :'tk', :'ruta', 'camara.mp4', 'video/mp4', 5000000, repeat('a', 64));
reset role;

-- Administración lo pasa a OT y se la asigna al técnico.
select pruebas.como(:'admin_a');
set local role authenticated;
select version as tv from public.tickets where id = :'tk' \gset
select public.convertir_ticket_en_ot(:'tk', :tv) as ot \gset
select version as v from public.ordenes_trabajo where id = :'ot' \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tec']::uuid[], null, :v);
reset role;

select pruebas.como(:'tec');
set local role authenticated;
select is((select public.pedido_de_ot(:'ot') ->> 'contacto_telefono'), '11 4567-8901', 'El técnico ve el contacto que dejó el local');
select is((select public.pedido_de_ot(:'ot') -> 'peligros' ->> 0), 'agua_electricidad', 'Y el peligro que marcó');
select is((select jsonb_array_length(public.pedido_de_ot(:'ot') -> 'archivos')), 1, 'Y el video del pedido');
select is((select count(*)::int from public.archivos where entidad = 'ticket' and entidad_id = :'tk'), 1, 'Puede abrir el archivo del pedido de su OT');
select is((select count(*)::int from storage.objects where name = :'ruta'), 1, 'Storage le deja leer el video');
select is((select count(*)::int from public.tickets), 0, 'Sigue sin ver los pedidos en general');
reset role;

select pruebas.como(:'tec2');
set local role authenticated;
select is(public.pedido_de_ot(:'ot'), null, 'Otro técnico no ve lo que mandó el local');
select is((select count(*)::int from public.archivos where entidad = 'ticket'), 0, 'Ni sus archivos');
reset role;

select * from finish();
rollback;
