begin;
\ir ../helpers/comunes.psql
select plan(9);

-- ADR 131: reporte guiado del portal del local.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'palermo');

select pruebas.como(:'enc');
set local role authenticated;
insert into public.tickets (empresa_id, local_id, titulo, urgencia, sintomas, funciona, afecta_venta, desde, horario,
                            contacto_nombre, contacto_telefono)
  values (:'emp_a', :'palermo', 'Heladera – No enfría', 'alta', array['no_enfria', 'pierde_agua'], 'no', 'un_poco', 'hoy',
          'antes_abrir', 'Ana', '11 4567-8901')
  returning id as t1 \gset
select results_eq(format($$ select sintomas, funciona, afecta_venta, horario, contacto_telefono from public.tickets where id = %L $$, :'t1'),
  $$ values (array['no_enfria', 'pierde_agua'], 'no', 'un_poco', 'antes_abrir', '11 4567-8901') $$,
  'El encargado guarda lo que contó al reportar');
select is((select urgencia::text from public.tickets where id = :'t1'), 'alta', 'Sin peligro queda la urgencia elegida');

insert into public.tickets (empresa_id, local_id, titulo, urgencia, atencion, peligros)
  values (:'emp_a', :'palermo', 'Gas – Huele raro', 'baja', 'programada', array['olor_gas']) returning id as t2 \gset
select results_eq(format($$ select urgencia::text, atencion::text from public.tickets where id = %L $$, :'t2'),
  $$ values ('urgente', 'inmediata') $$, 'Con peligro queda urgente y de atención inmediata');

select throws_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo, sintomas) values (%L, %L, 'x', array['explota']) $$,
  :'emp_a', :'palermo'), '23514', null, 'No acepta un síntoma que no está en la lista');
select throws_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo, funciona) values (%L, %L, 'x', 'tal_vez') $$,
  :'emp_a', :'palermo'), '23514', null, 'Ni una respuesta que no existe');
select throws_ok(format($$ insert into public.tickets (empresa_id, local_id, titulo, contacto_telefono) values (%L, %L, 'x', %L) $$,
  :'emp_a', :'palermo', repeat('1', 41)), '23514', null, 'Ni un teléfono larguísimo');
select throws_ok(format($$ update public.tickets set sintomas = array['otro'] where id = %L $$, :'t1'),
  '42501', null, 'Lo que contó el local no se cambia después');
reset role;

select pruebas.como(:'admin_a');
set local role authenticated;
select is((select contacto_nombre from public.tickets where id = :'t1'), 'Ana', 'Administración ve el contacto');
reset role;

select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.tickets where id = :'t1'), 0, 'Otra empresa no ve el pedido');
reset role;

select * from finish();
rollback;
