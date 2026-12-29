begin;
\ir ../helpers/comunes.psql
select plan(18);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('encargado@a.test') as encargado \gset
select pruebas.crear_usuario('encargado2@a.test') as encargado2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Belgrano') returning id as belgrano \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'encargado2', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc2 \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo'), (:'m_enc2', :'belgrano');
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select public.crear_orden_trabajo(:'emp_a', :'palermo', 'Freidora', null, 'media', null, null, null, null, null) as ot \gset
select public.asignar_tecnicos_ot(:'ot', array[:'tecnico']::uuid[], null, 1) as v \gset
reset role;

-- Una firma de 12 puntos en el lienzo de 600 × 200.
\set firma '''[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60]],[[100,100],[110,110],[120,120],[130,130],[140,140],[150,150]]]'''

select ok(privado.firma_valida(:firma::jsonb), 'Una firma con trazos es válida');
select ok(not privado.firma_valida('[[[10,10],[20,20]]]'), 'Dos puntos no son una firma');
select ok(not privado.firma_valida('[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60],[70,70],[80,80],[90,90],[999,10]]]'),
  'Los puntos tienen que estar dentro del lienzo');

-- Con la OT asignada (sin empezar) no se firma.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(
  format($$ select public.firmar_conformidad(%L, 'Laura Encargada', null, true, 5, null, %L) $$, :'ot', :firma),
  '22023', 'La conformidad se firma con la OT en curso o recién finalizada.', 'Con la OT sin empezar no se firma');
select public.cambiar_estado_ot(:'ot', 'en_curso', null, :v) as v \gset
-- En el celular del técnico: el encargado escribe su nombre y firma.
select throws_ok(
  format($$ select public.firmar_conformidad(%L, 'Laura Encargada', null, true, 5, null, '[[[1,1]]]') $$, :'ot'),
  '22023', 'Dibujá la firma en el recuadro.', 'Sin firma dibujada no se registra');
select throws_ok(
  format($$ select public.firmar_conformidad(%L, 'Laura Encargada', null, false, 2, '', %L) $$, :'ot', :firma),
  '22023', 'Contá qué quedó mal.', 'Si no está conforme tiene que decir qué quedó mal');
select public.firmar_conformidad(:'ot', 'Laura Encargada', 'Encargada', true, 5, 'Todo bien', :firma) as c1 \gset
select results_eq(
  format($$ select firmante_usuario_id, registrado_por, conforme, estado_ot::text, length(hash_contenido)
           from public.conformidades where id = %L $$, :'c1'),
  format($$ values (null::uuid, %L::uuid, true, 'en_curso', 64) $$, :'tecnico'),
  'Queda registrada por el técnico, sin usuario firmante, con la huella del contenido');
select throws_ok(
  format($$ update public.conformidades set conforme = false where id = %L $$, :'c1'),
  '42501', null, 'La conformidad no se edita');
select throws_ok(
  format($$ delete from public.conformidades where id = %L $$, :'c1'),
  '42501', null, 'Ni se borra');
select throws_ok(
  format($$ insert into public.conformidades (empresa_id, ot_id, local_id, nombre_firmante, conforme, firma_escrita, estado_ot, registrado_por, hash_contenido)
            values (%L, %L, %L, 'X', true, true, 'en_curso', %L, repeat('a', 64)) $$, :'emp_a', :'ot', :'palermo', :'tecnico'),
  '42501', null, 'Ni se inserta por fuera de la función');
reset role;
select is((select count(*)::int from public.eventos where tipo = 'conformidad.firmada'), 1, 'Emite el evento');

-- Otro técnico, no asignado, no firma.
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(
  format($$ select public.firmar_conformidad(%L, 'X Y', null, true, null, null, %L) $$, :'ot', :firma),
  '42501', null, 'Un técnico no asignado no firma');
reset role;

-- El encargado firma con su sesión desde el ticket; puede firmar con el nombre (sin dibujar).
select pruebas.como(:'encargado');
set local role authenticated;
select results_eq(format($$ select numero is not null, estado::text, puede_firmar from public.ot_para_conformidad(%L) $$, :'ot'),
  $$ values (true, 'en_curso', true) $$, 'El encargado ve el estado de la OT de su local');
select public.firmar_conformidad(:'ot', 'Laura Encargada', null, false, 2, 'Sigue goteando', null, true) as c2 \gset
select results_eq(
  format($$ select firmante_usuario_id, firma is null, firma_escrita from public.conformidades where id = %L $$, :'c2'),
  format($$ values (%L::uuid, true, true) $$, :'encargado'),
  'Con su sesión queda como firmante y puede firmar escribiendo el nombre');
select is((select count(*)::int from public.conformidades), 2, 'El encargado ve las conformidades de su local');
reset role;

-- El encargado de otro local no ve ni firma.
select pruebas.como(:'encargado2');
set local role authenticated;
select is((select count(*)::int from public.ot_para_conformidad(:'ot')), 0, 'El encargado de otro local no ve la OT');
select throws_ok(
  format($$ select public.firmar_conformidad(%L, 'X Y', null, true, null, null, %L) $$, :'ot', :firma),
  '42501', null, 'Ni firma su conformidad');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.conformidades), 0, 'La empresa B no ve conformidades de la A');
reset role;

select * from finish();
rollback;
