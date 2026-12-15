begin;
\ir ../helpers/comunes.psql
select plan(10);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.herramientas (empresa_id, codigo, nombre, modalidad) values (:'emp_a', 'TAL-01', 'Taladro', 'ambas') returning id as taladro \gset
insert into public.herramientas (empresa_id, codigo, nombre, modalidad) values (:'emp_a', 'PIN-01', 'Pinza', 'ambas') returning id as pinza \gset
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.herramientas (empresa_id, codigo, nombre) values (:'emp_b', 'OTR-01', 'Otra') returning id as otra \gset
reset role;

-- El técnico pide 2 herramientas; el admin aprueba y va al pañol.
select pruebas.como(:'tecnico');
set local role authenticated;
select public.crear_solicitud(:'emp_a', 'herramienta', null, null, null, false, 'Para la obra',
  '[{"descripcion":"Taladro","cantidad":1},{"descripcion":"Pinza","cantidad":1}]') as s1 \gset
select throws_ok(format($$ select public.entregar_herramienta_solicitud(%L, %L, 'prestamo', null, 'Técnico', '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]', false, 1) $$, :'s1', :'taladro'),
  '42501', 'No tenés permiso para entregar herramientas.', 'El técnico no se entrega herramientas');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select is(public.cambiar_estado_solicitud(:'s1', 'aprobar', null, 1)::text, 'en_panol', 'Aprobada, al pañol');
select (select version from public.solicitudes where id = :'s1') as v1 \gset
select throws_ok(format($$ select public.entregar_herramienta_solicitud(%L, %L, 'prestamo', null, 'Técnico', '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]', false, %s) $$, :'s1', :'otra', :'v1'),
  '22023', 'Elegí una herramienta de la empresa.', 'Herramienta de otra empresa');
select throws_ok(format($$ select public.entregar_herramienta_solicitud(%L, %L, 'prestamo', null, 'Técnico', null, false, %s) $$, :'s1', :'taladro', :'v1'),
  null, null, 'Pide la firma');
select public.entregar_herramienta_solicitud(:'s1', :'taladro', 'prestamo', null, 'Técnico de prueba',
  '[[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]]', false, :'v1') as a1 \gset
select is((select estado::text from public.solicitudes where id = :'s1'), 'en_panol', 'Falta una: sigue en el pañol');
select is((select tecnico_id::text || '/' || solicitud_id::text from public.asignaciones_herramienta where id = :'a1'),
  :'tecnico' || '/' || :'s1', 'Prestada a quien la pidió y ligada a la solicitud');
select is((select estado::text from public.herramientas where id = :'taladro'), 'prestada', 'El taladro queda prestado');
select is((select string_agg(comentario, '|') from public.solicitud_historial where solicitud_id = :'s1' and comentario like 'Herramienta%'),
  'Herramienta entregada: Taladro (TAL-01). Falta 1.', 'Queda en el historial');
select (select version from public.solicitudes where id = :'s1') as v2 \gset
select public.entregar_herramienta_solicitud(:'s1', :'pinza', 'asignacion', null, 'Técnico de prueba', null, true, :'v2');
select is((select estado::text from public.solicitudes where id = :'s1'), 'entregada', 'Con las dos: entregada');
select throws_ok(format($$ select public.entregar_herramienta_solicitud(%L, %L, 'prestamo', null, 'X', null, true, %s) $$, :'s1', :'pinza', :'v2'),
  null, null, 'Ya entregada no deja más');
reset role;

select * from finish();
rollback;
