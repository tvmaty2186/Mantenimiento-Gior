begin;
\ir ../helpers/comunes.psql
select plan(8);

-- ADR 115: quien empezó una recorrida sin terminar la puede eliminar (queda cancelada; la OT no se borra).
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('supervisor@a.test') as supervisor \gset
select pruebas.crear_usuario('otro@a.test') as otro \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.formularios (empresa_id, nombre, uso, borrador)
  values (:'emp_a', 'Recorrida', 'local', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"Recorrida","campos":[
    {"id":"tareas","tipo":"tareas","etiqueta":"Tareas a programar","obligatorio":false,"config":{"max":20}}]}]}')
  returning id as form \gset
select public.publicar_formulario(:'form', 1);
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'supervisor', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_sup', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id)
  values (:'otro', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_otro \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_otro', :'palermo');
reset role;

select pruebas.como(:'supervisor');
set local role authenticated;
select public.iniciar_recorrida(:'palermo', :'form') as ot \gset
select id as of from public.ot_formularios where ot_id = :'ot' \gset
select public.guardar_respuesta_formulario(:'of',
  '{"tareas":[{"id":"t1","descripcion":"Pintar el salón","especialidad_id":null,"urgencia":"baja"}]}', false, '{}', false);
select public.iniciar_recorrida(:'palermo', :'form') as ot2 \gset
select id as of2 from public.ot_formularios where ot_id = :'ot2' \gset
select public.guardar_respuesta_formulario(:'of2',
  '{"tareas":[{"id":"t1","descripcion":"Cambiar lámparas","especialidad_id":null,"urgencia":"media"}]}', false, '{}', true);
reset role;

-- Otra persona (aunque vea la OT) no la elimina; otra empresa tampoco.
select pruebas.como(:'otro');
set local role authenticated;
select throws_ok(format($$ select public.eliminar_recorrida(%L, %s) $$, :'ot',
  (select version from public.ordenes_trabajo where id = :'ot')), '42501', null, 'Solo quien la empezó la elimina');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.eliminar_recorrida(%L, 1) $$, :'ot'), '42501', null, 'Otra empresa no la elimina');
reset role;

select pruebas.como(:'supervisor');
set local role authenticated;
select throws_ok(format($$ select public.eliminar_recorrida(%L, 0) $$, :'ot'), '40001', null, 'Con versión vieja avisa conflicto');
select throws_ok(format($$ select public.eliminar_recorrida(%L, %s) $$, :'ot2',
  (select version from public.ordenes_trabajo where id = :'ot2')), '22023', null, 'Si ya se envió el formulario no se elimina');
select lives_ok(format($$ select public.eliminar_recorrida(%L, %s) $$, :'ot',
  (select version from public.ordenes_trabajo where id = :'ot')), 'Quien la empezó la elimina');
reset role;

select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'cancelada', 'Queda cancelada');
select is((select count(*)::int from public.respuestas_formulario where ot_id = :'ot'), 0, 'Se descarta el borrador');
select is((select motivo from public.ot_historial where ot_id = :'ot' and estado_nuevo = 'cancelada'),
  'Recorrida eliminada por quien la empezó.', 'El historial dice por qué');

select * from finish();
rollback;
