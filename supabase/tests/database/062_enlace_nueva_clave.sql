begin;
\ir ../helpers/comunes.psql
select plan(9);

-- Enlace para elegir clave nueva (ADR 109): sirve aunque la persona ya haya entrado,
-- pero nunca para una cuenta con más poder que quien lo pide.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('rrhh@a.test') as rrhh \gset
select pruebas.crear_usuario('tecnico@a.test') as tecnico \gset
select pruebas.crear_usuario('doble@a.test') as doble \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

-- El técnico ya entró (abrió el enlace) y no eligió clave: así quedó trabado en la prueba.
update auth.users set last_sign_in_at = now() where id = :'tecnico';

select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.roles (empresa_id, nombre) values (:'emp_a', 'RRHH') returning id as rol_rrhh \gset
insert into public.rol_permisos (rol_id, permiso_codigo, alcance) values
  (:'rol_rrhh', 'usuarios.ver', 'empresa'), (:'rol_rrhh', 'usuarios.invitar', 'empresa');
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'rrhh', :'emp_a', :'rol_rrhh'),
  (:'tecnico', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'doble', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));

select is(public.email_para_reenviar(:'emp_a', :'tecnico'), 'tecnico@a.test',
  'El administrador pide enlace para alguien que ya entró');
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'admin_a'),
  '42501', null, 'Para uno mismo no (se cambia desde Mi legajo)');
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_b', :'admin_b'),
  '42501', null, 'En otra empresa no');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'doble', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'doble'),
  '42501', null, 'Si también está en otra empresa, no (el enlace le abriría esa)');
reset role;

-- RRHH invita pero no tiene los permisos del Técnico ni del Administrador.
select pruebas.como(:'rrhh');
set local role authenticated;
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'admin_a'),
  '42501', null, 'No se pide enlace para alguien con más permisos');
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'tecnico'),
  '42501', null, 'Ni para un rol con permisos que quien pide no tiene');
reset role;

-- El superadministrador puede (es quien resuelve los casos de varias empresas).
select pruebas.como(:'super');
set local role authenticated;
select is(public.email_para_reenviar(:'emp_a', :'doble'), 'doble@a.test', 'El superadministrador sí');
reset role;

-- Nadie pide un enlace para un superadministrador, salvo otro.
select pruebas.como(:'admin_a');
set local role authenticated;
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'super', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'super'),
  '42501', null, 'Para un superadministrador no');
-- Desactivado: no.
update public.membresias set activo = false where usuario_id = :'tecnico' and empresa_id = :'emp_a';
select throws_ok(format($$ select public.email_para_reenviar(%L, %L) $$, :'emp_a', :'tecnico'),
  '22023', null, 'A quien está desactivado no');
reset role;

select * from finish();
rollback;
