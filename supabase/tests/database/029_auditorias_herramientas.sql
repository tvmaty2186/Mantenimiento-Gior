begin;
\ir ../helpers/comunes.psql
select plan(34);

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
insert into public.depositos (empresa_id, nombre) values (:'emp_a', 'Pañol central') returning id as dep \gset
insert into public.herramientas (empresa_id, codigo, nombre, deposito_id) values (:'emp_a', 'TAL-01', 'Taladro', :'dep') returning id as taladro \gset
reset role;

-- Lista de técnicos: la ve cualquiera de la empresa; otra empresa no.
select pruebas.como(:'panol');
set local role authenticated;
select is((select count(*)::int from public.tecnicos_auditoria(:'emp_a')), 2, 'El pañol ve los dos técnicos');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tecnicos_auditoria(:'emp_a')), 0, 'Otra empresa no ve los técnicos');
reset role;

-- El técnico no manda auditorías; plazo mínimo 24 h.
select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.crear_auditoria(%L, array[%L]::uuid[], now() + interval '2 days', null) $$, :'emp_a', :'tecnico'),
  '42501', null, 'El técnico no manda auditorías');
reset role;

select pruebas.como(:'panol');
set local role authenticated;
select throws_ok(format($$ select public.crear_auditoria(%L, array[%L]::uuid[], now() + interval '3 hours', null) $$, :'emp_a', :'tecnico'),
  '22023', null, 'Plazo de 24 h como mínimo');
select public.crear_auditoria(:'emp_a', array[:'tecnico']::uuid[], now() + interval '2 days', 'Cargá lo tuyo') as aud_ini \gset
select is((select count(*)::int from public.auditoria_respuestas where auditoria_id = :'aud_ini'), 1, 'Una respuesta por técnico');
select is((select tipo from public.auditoria_respuestas where auditoria_id = :'aud_ini'), 'inicial', 'Sin lista de herramientas: le toca la inicial');
reset role;

select id as resp_ini from public.auditoria_respuestas where auditoria_id = :'aud_ini' \gset
select is((select count(*)::int from public.notificaciones where usuario_id = :'tecnico' and tipo = 'auditoria.recibida'), 1, 'Le llega el aviso');

-- Inventario inicial: el técnico agrega, saca la foto y envía.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.agregar_item_auditoria(:'resp_ini', 'Pinza pelacables', 'asignacion') as item1 \gset
select throws_ok(format($$ select public.responder_item_auditoria(%L, 'bien', 'la_tengo', null, null, null, null, 1) $$, :'item1'),
  '22023', null, 'Sin foto no se guarda');
select (:'emp_a' || '/auditoria_item/' || :'item1' || '/' || gen_random_uuid() || '.jpg') as ruta1 \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta1');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'auditoria_item', :'item1', :'ruta1', 'foto.jpg', 'image/jpeg', 100, repeat('c', 64)) returning id as foto1 \gset
select lives_ok(format($$ select public.responder_item_auditoria(%L, 'bien', 'la_tengo', null, %L, -34.6, -58.4, 1) $$, :'item1', :'foto1'),
  'Con foto se guarda');
select throws_ok(format($$ select public.responder_item_auditoria(%L, 'bien', 'prestada', %L, null, null, null, 2) $$, :'item1', :'tecnico'),
  '22023', null, 'No se presta a sí mismo');
select public.enviar_auditoria(:'resp_ini', -34.6, -58.4, 15);
select is((select estado from public.auditoria_respuestas where id = :'resp_ini'), 'enviada', 'Queda enviada');
select throws_ok(format($$ select public.agregar_item_auditoria(%L, 'Otra', 'prestamo') $$, :'resp_ini'), '22023', null, 'Enviada no se cambia');
select throws_ok(format($$ select public.revisar_item_auditoria(%L, 'aceptada', null, 2) $$, :'item1'), '42501', null, 'El técnico no se revisa');
reset role;

-- Otro técnico no ve la respuesta ajena.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.auditoria_items where respuesta_id = :'resp_ini'), 0, 'Otro técnico no ve los ítems');
select is((select count(*)::int from public.archivos where entidad = 'auditoria_item'), 0, 'Ni la foto');
reset role;

-- El pañol revisa: al aceptar pasa a lo declarado.
select pruebas.como(:'panol');
set local role authenticated;
select is((select count(*)::int from public.archivos where entidad = 'auditoria_item'), 1, 'El pañol ve la foto');
select throws_ok(format($$ select public.revisar_item_auditoria(%L, 'observada', '', 2) $$, :'item1'), '22023', null, 'Observar pide nota');
select public.revisar_item_auditoria(:'item1', 'aceptada', null, 2);
select is((select descripcion || '|' || modalidad from public.herramientas_declaradas where tecnico_id = :'tecnico'),
  'Pinza pelacables|asignacion', 'Lo aceptado queda declarado');
select is((select estado from public.auditoria_respuestas where id = :'resp_ini'), 'revisada', 'Todo revisado: queda revisada');

-- Control: la lista sale de lo entregado y lo declarado.
select public.entregar_herramienta(:'taladro', :'tecnico', 'asignacion', null, null, null, null, 'Técnico', null, true);
select public.crear_auditoria(:'emp_a', array[:'tecnico']::uuid[], now() + interval '2 days', null) as aud_ctl \gset
reset role;
select id as resp_ctl from public.auditoria_respuestas where auditoria_id = :'aud_ctl' \gset
select is((select count(*)::int from public.auditoria_items where respuesta_id = :'resp_ctl'), 2, 'Control: taladro + pinza declarada');
select is((select tipo from public.auditoria_respuestas where id = :'resp_ctl'), 'control', 'Con lista: le toca el control');
select is((select tipo from public.auditorias_herramienta where id = :'aud_ctl'), 'control', 'La auditoría queda de control');

select pruebas.como(:'tecnico');
set local role authenticated;
select id as item_t from public.auditoria_items where respuesta_id = :'resp_ctl' and herramienta_id is not null \gset
select id as item_p from public.auditoria_items where respuesta_id = :'resp_ctl' and declarada_id is not null \gset
select throws_ok(format($$ select public.quitar_item_auditoria(%L) $$, :'item_t'), '22023', null, 'Lo de la lista no se quita');
select lives_ok(format($$ select public.responder_item_auditoria(%L, 'danada', 'perdida', null, null, null, null, 1) $$, :'item_p'),
  'Perdida: sin foto');
select (:'emp_a' || '/auditoria_item/' || :'item_t' || '/' || gen_random_uuid() || '.jpg') as ruta2 \gset
insert into storage.objects (bucket_id, name) values ('archivos', :'ruta2');
insert into public.archivos (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256)
  values (:'emp_a', 'auditoria_item', :'item_t', :'ruta2', 'foto.jpg', 'image/jpeg', 100, repeat('d', 64)) returning id as foto2 \gset
select throws_ok(format($$ select public.responder_item_auditoria(%L, 'bien', 'la_tengo', null, %L, null, null, 2) $$, :'item_p', :'foto2'),
  '22023', null, 'La foto tiene que ser de ese ítem');
select public.responder_item_auditoria(:'item_t', 'bien', 'prestada', :'tecnico2', :'foto2', null, null, 1);
select public.enviar_auditoria(:'resp_ctl', null, null, null);
reset role;

-- El que recibió el préstamo lo ve y lo confirma.
select pruebas.como(:'tecnico2');
set local role authenticated;
select is((select count(*)::int from public.auditoria_items where id = :'item_t'), 1, 'El que lo recibió ve el ítem');
select public.confirmar_prestamo_auditoria(:'item_t', true);
select is((select confirmacion_prestamo from public.auditoria_items where id = :'item_t'), 'confirmada', 'Confirma que la tiene');
reset role;

select pruebas.como(:'panol');
set local role authenticated;
select public.revisar_item_auditoria(:'item_p', 'aceptada', null, 2);
select is((select situacion from public.herramientas_declaradas where tecnico_id = :'tecnico'), 'perdida', 'Aceptada la pérdida, queda perdida');
reset role;

-- Otra empresa no ve nada.
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.auditorias_herramienta) + (select count(*)::int from public.auditoria_items)
          + (select count(*)::int from public.herramientas_declaradas), 0, 'Otra empresa no ve auditorías');
reset role;

-- Programadas.
select pruebas.como(:'panol');
set local role authenticated;
insert into public.auditoria_programas (empresa_id, nombre, por_mes, hora_desde, hora_hasta, plazo_horas)
  values (:'emp_a', 'Mensual', 2, 9, 12, 48) returning id as prog \gset
select ok((select proxima_en > now() from public.auditoria_programas where id = :'prog'), 'Se calcula la próxima');
reset role;
update public.auditoria_programas set proxima_en = now() - interval '1 minute', version = version where id = :'prog';
select is(privado.disparar_auditorias(), 1, 'La tarea dispara la programada');
select ok((select count(*) = 2 from public.auditoria_respuestas r join public.auditorias_herramienta a on a.id = r.auditoria_id
           where a.programa_id = :'prog'), 'Va a todos los técnicos');
select is((select tipo from public.auditorias_herramienta where programa_id = :'prog'), 'mixta',
  'Uno tiene lista y el otro no: la auditoría es mixta');
select is((select r.tipo from public.auditoria_respuestas r join public.auditorias_herramienta a on a.id = r.auditoria_id
           where a.programa_id = :'prog' and r.tecnico_id = :'tecnico2'), 'inicial', 'Al que no tiene lista le toca la inicial');

select * from finish();
rollback;
