begin;
\ir ../helpers/comunes.psql
select plan(9);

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
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Plomería') returning id as plomeria \gset
insert into public.tickets (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'Pierde agua la canilla') returning id as tk \gset
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_b', 'Otra') returning id as otra \gset
select throws_ok(format($$ select public.registrar_propuesta_ia(%L, null, 'alta', null, null, null, 'x', 'prueba') $$, :'tk'),
  '42501', 'No tenés permiso para hacer esto.', 'Otra empresa no pide sugerencias');
reset role;

select pruebas.como(:'tecnico');
set local role authenticated;
select throws_ok(format($$ select public.registrar_propuesta_ia(%L, null, 'alta', null, null, null, 'x', 'prueba') $$, :'tk'),
  '42501', 'No tenés permiso para hacer esto.', 'El técnico no pide sugerencias');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select public.registrar_propuesta_ia(:'tk', :'plomeria', 'alta', 'inmediata', :'tecnico', 'Hola, mañana pasa un técnico.',
  'Pierde agua: plomería.', 'prueba') as p1 \gset
select is((select estado || '/' || area_gestion_id::text || '/' || tecnico_id::text from public.propuestas_ia where id = :'p1'),
  'pendiente/' || :'plomeria' || '/' || :'tecnico', 'Queda pendiente con lo que propuso');
select is((select actor_tipo::text from public.auditoria where tabla = 'propuestas_ia' and registro_id = :'p1' and accion = 'INSERT'),
  'agente_ia', 'En auditoría figura como agente de IA');
-- Una especialidad de otra empresa no se guarda.
select public.registrar_propuesta_ia(:'tk', :'otra', 'media', null, null, null, 'Segunda', 'prueba') as p2 \gset
select is((select area_gestion_id from public.propuestas_ia where id = :'p2'), null, 'Especialidad ajena: no se guarda');
select is((select estado from public.propuestas_ia where id = :'p1'), 'descartada', 'La nueva reemplaza a la pendiente');
select lives_ok(format($$ select public.resolver_propuesta_ia(%L, true) $$, :'p2'), 'Se aplica');
select throws_ok(format($$ select public.resolver_propuesta_ia(%L, false) $$, :'p2'),
  '22023', 'Esta sugerencia ya se resolvió.', 'No se resuelve dos veces');
select throws_ok(format($$ update public.propuestas_ia set estado = 'pendiente' where id = %L $$, :'p2'),
  '42501', null, 'No se edita a mano');
reset role;

select * from finish();
rollback;
