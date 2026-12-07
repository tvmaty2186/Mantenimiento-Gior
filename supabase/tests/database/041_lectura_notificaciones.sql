begin;
\ir ../helpers/comunes.psql
select plan(14);

select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('tecnico2@a.test') as tecnico2 \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tecnico2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
reset role;

select privado.notificar(:'emp_a', :'tecnico', 'ot.asignada', 'Te asignaron una OT', 'Revisá la heladera', null);
select privado.notificar(:'emp_a', :'tecnico', 'ot.asignada', 'Otra OT', null, null);
select id as aviso1 from public.notificaciones where titulo = 'Te asignaron una OT' \gset
select id as aviso2 from public.notificaciones where titulo = 'Otra OT' \gset

-- Otro técnico no puede confirmar un aviso ajeno.
select pruebas.como(:'tecnico2');
set local role authenticated;
select throws_ok(format($$ select public.confirmar_lectura_notificacion(%L, 'app') $$, :'aviso1'),
  'P0002', 'No encontramos el aviso.', 'No confirma avisos de otra persona');
reset role;

-- El técnico confirma: queda la constancia con hora del servidor y origen app.
select pruebas.como(:'tecnico');
set local role authenticated;
select isnt(public.confirmar_lectura_notificacion(:'aviso1', 'app'), null, 'Confirma la lectura');
select is((select count(*)::int from public.notificacion_lecturas), 1, 'Queda una constancia');
select is((select origen from public.notificacion_lecturas), 'app', 'Registra que se leyó en la app');
select is((select leida_en from public.notificacion_lecturas), (select leida_en from public.notificaciones where id = :'aviso1'),
  'La constancia tiene la misma hora que el aviso');
select lives_ok(format($$ select public.confirmar_lectura_notificacion(%L, 'app') $$, :'aviso1'),
  'Confirmar de nuevo no falla');
select is((select count(*)::int from public.notificacion_lecturas), 1, 'Confirmar de nuevo no duplica');

-- No se puede desmarcar ni cambiar la hora.
select throws_ok(format($$ update public.notificaciones set leida_en = null where id = %L $$, :'aviso1'),
  '42501', 'Un aviso leído no se puede desmarcar.', 'No se desmarca un aviso leído');
-- Marcarlo directo (como el panel) usa la hora del servidor aunque se mande otra.
update public.notificaciones set leida_en = '2000-01-01' where id = :'aviso2';
select ok((select leida_en > '2020-01-01' from public.notificaciones where id = :'aviso2'), 'La hora la pone el servidor');
select is((select origen from public.notificacion_lecturas where notificacion_id = :'aviso2'), 'panel',
  'Marcar directo deja constancia de origen panel');

-- Las constancias son inmutables y no se escriben a mano.
select throws_ok($$ update public.notificacion_lecturas set origen = 'panel' $$, '42501', null, 'No se modifica una constancia');
select throws_ok($$ delete from public.notificacion_lecturas $$, '42501', null, 'No se borra una constancia');
reset role;

-- Aislamiento: el admin de A ve las constancias (auditoría); el de B no; el otro técnico tampoco.
select pruebas.como(:'admin_a');
set local role authenticated;
select is((select count(*)::int from public.notificacion_lecturas), 2, 'El admin de la empresa ve las constancias');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.notificacion_lecturas), 0, 'Otra empresa no ve las constancias');
reset role;

select * from finish();
rollback;
