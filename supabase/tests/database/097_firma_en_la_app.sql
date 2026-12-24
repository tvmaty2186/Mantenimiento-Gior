begin;
\ir ../helpers/comunes.psql
select plan(35);

\set firma '''[[[10,10],[20,20],[30,30],[40,40],[50,50],[60,60]],[[100,100],[110,110],[120,120],[130,130],[140,140],[150,150]]]'''

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset
select pruebas.crear_usuario('panol@a.test') as panol \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'panol', :'emp_a', pruebas.rol(:'emp_a', 'Pañol / Suministro'));
insert into public.sitios (empresa_id, nombre, tipos, lat, lng, radio_m) values (:'emp_a', 'Taller', '{taller}', -34.6, -58.4, 100) returning id as sitio \gset
insert into public.herramientas (empresa_id, codigo, nombre) values (:'emp_a', 'TAL-01', 'Taladro') returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre) values (:'emp_a', 'PIN-01', 'Pinza') returning id as pinza \gset
select public.guardar_entrega_programada(:'emp_a', null, :'tecnico', :'sitio', null, '[{"descripcion":"Guantes","categoria":"epp","cantidad":2}]') as ent \gset
reset role;

-- Retiro en el pañol: antes de que se la den no hay nada para firmar.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'ent', :firma), '22023', 'Todavía no te la dieron: retirala en el pañol.', 'Sin retirarla no se firma');
select throws_ok(format($$ select public.rechazar_entrega(%L, 'No') $$, :'ent'), '22023', null, 'Ni se rechaza');
select throws_ok(format($$ select public.dar_entrega(%L) $$, :'ent'), '42501', null, 'El técnico no se entrega a sí mismo');
select is(jsonb_array_length(public.entregas_para_confirmar(:'emp_a')), 0, 'No figura para firmar');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.dar_entrega(%L) $$, :'ent'), '42501', null, 'Otra empresa no entrega');
reset role;

select pruebas.como(:'panol');
set local role authenticated;
select lives_ok(format($$ select public.dar_entrega(%L) $$, :'ent'), 'El pañol la entrega sin pedir firma');
select is((select estado || '/' || (dada_por = :'panol')::text from public.entregas_programadas where id = :'ent'), 'pendiente/true', 'Queda esperando la firma');
select throws_ok(format($$ select public.dar_entrega(%L) $$, :'ent'), '22023', null, 'No se da dos veces');
select throws_ok(format($$ select public.guardar_entrega_programada(%L, %L, %L, %L, null, '[{"descripcion":"Otra cosa","cantidad":9}]', %s) $$,
  :'emp_a', :'ent', :'tecnico', :'sitio', (select version from public.entregas_programadas where id = :'ent')), '22023', null, 'Lo que ya se dio no se cambia');
select throws_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'ent', :firma), '42501', null, 'El pañol no firma por el técnico');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'entrega.para_confirmar'), 1, 'Al técnico le llega para firmar');

select pruebas.como(:'tecnico');
set local role authenticated;
select is((public.registrar_ubicacion(:'emp_a', -34.6, -58.4, 10, null, 'accion') ->> 'avisos')::int, 0, 'Ya la tiene: no le avisa que la retire');
select is(public.entregas_para_confirmar(:'emp_a') -> 0 ->> 'entrega', 'panol', 'Dice quién se la dio');
select isnt(public.confirmar_entrega(:'ent', :firma::jsonb), null, 'La firma en la app');
reset role;
select is((select entregado_por from public.entrega_recepciones where entrega_id = :'ent'), :'panol'::uuid, 'La constancia dice quién la entregó');
select is((select count(*)::int from public.notificaciones where usuario_id = :'panol' and tipo = 'entrega.recibida'), 1, 'Le avisa a quien la entregó');

-- Herramienta: el técnico la firma o dice que no la recibió.
select pruebas.como(:'panol');
set local role authenticated;
select public.entregar_herramienta(:'taladro', :'tecnico', 'prestamo', null, 'Obra', null, null) as a1 \gset
select public.entregar_herramienta(:'pinza', :'tecnico', 'asignacion', null, null, null, null) as a2 \gset
select throws_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'a1', :firma), '42501', null, 'El pañol no firma la herramienta por el técnico');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and entidad = 'asignaciones_herramienta'), 2, 'El aviso abre la firma');
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'a1', :firma), '42501', null, 'Otro técnico tampoco');
select throws_ok(format($$ select public.rechazar_entrega(%L, 'x') $$, :'a1'), '42501', null, 'Ni la rechaza');
select is(jsonb_array_length(public.entregas_para_confirmar(:'emp_a')), 0, 'Ni la ve');
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select is((select x ->> 'tipo' || ' ' || (x -> 'items' -> 0 ->> 'nombre') || ' ' || (x ->> 'devolver_antes' is not null)::text
  from jsonb_array_elements(public.entregas_para_confirmar(:'emp_a')) x where x ->> 'id' = :'a1'), 'prestamo Taladro (TAL-01) true', 'La ve para firmar, con la fecha de devolución');
select is((public.resumen_app(:'emp_a') ->> 'entregas')::int, 2, 'El inicio de la app cuenta las dos');
select throws_ok(format($$ select public.confirmar_entrega(%L, null) $$, :'a1'), '22023', 'Falta tu firma.', 'Sin firma no');
select isnt(public.confirmar_entrega(:'a1', :firma::jsonb), null, 'Firma el taladro');
select throws_ok(format($$ select public.confirmar_entrega(%L, %L) $$, :'a1', :firma), '22023', null, 'Una sola vez');
select throws_ok(format($$ select public.rechazar_entrega(%L, 'x') $$, :'a1'), '22023', null, 'Firmada no se rechaza');
select throws_ok(format($$ select public.rechazar_entrega(%L, ' ') $$, :'a2'), '22023', 'Contá qué pasó.', 'Pide qué pasó');
select lives_ok(format($$ select public.rechazar_entrega(%L, 'Nunca me la dieron') $$, :'a2'), 'Avisa que no recibió la pinza');
reset role;
select is((select estado::text from public.herramientas where id = :'pinza'), 'disponible', 'La pinza vuelve a estar disponible');
select is((select count(*)::int from public.notificaciones where usuario_id = :'panol' and tipo = 'entrega.rechazada'), 1, 'Y le avisa a quien la registró');

-- Sin firmar, se deshace sin pedirle la firma de devolución; firmada, la pide.
select pruebas.como(:'panol');
set local role authenticated;
select throws_ok(format($$ select public.devolver_herramienta(%L, 'ok', null, null, null) $$, :'a1'), '22023', null, 'Firmada: la devolución se firma');
select public.entregar_herramienta(:'pinza', :'tecnico2', 'asignacion', null, null, null, null) as a3 \gset
select is(public.devolver_herramienta(:'a3', 'ok', null, null, null)::text, 'disponible', 'Sin firmar: se deshace');
reset role;

-- Desde una solicitud: si dice que no la recibió, vuelve al pañol y se puede dar otra.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'herramienta', null, null, null, false, 'Obra', '[{"descripcion":"Pinza","cantidad":1}]') as sol \gset
reset role;
select pruebas.como(:'admin_a');
set local role authenticated;
select public.cambiar_estado_solicitud(:'sol', 'aprobar', null, 1);
select public.entregar_herramienta_solicitud(:'sol', :'pinza', 'asignacion', null, (select version from public.solicitudes where id = :'sol')) as a4 \gset
reset role;
select pruebas.como(:'tecnico');
set local role authenticated;
select public.rechazar_entrega(:'a4', 'Me dieron otra');
reset role;
select is((select estado::text from public.solicitudes where id = :'sol'), 'en_panol', 'La solicitud vuelve al pañol');
select pruebas.como(:'admin_a');
set local role authenticated;
select public.entregar_herramienta_solicitud(:'sol', :'pinza', 'asignacion', null, (select version from public.solicitudes where id = :'sol'));
select is((select estado::text from public.solicitudes where id = :'sol'), 'entregada', 'Y se le da de nuevo');
reset role;

select * from finish();
rollback;
