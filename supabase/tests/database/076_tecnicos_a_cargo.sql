begin;
\ir ../helpers/comunes.psql
select plan(26);

-- ADR 132: técnicos a cargo de un supervisor regional.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('regional@a.test') as regional \gset
select pruebas.crear_usuario('tec1@a.test') as tec1 \gset
select pruebas.crear_usuario('tec2@a.test') as tec2 \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('tec.b@b.test') as tec_b \gset

select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;

insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Quilmes') returning id as quilmes \gset
insert into public.locales (empresa_id, nombre) values (:'emp_b', 'Otro grupo') returning id as otro \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'regional', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional'))
  returning id as m_reg, version as v_reg \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_reg', :'palermo');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec1', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec2', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local'))
  returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_enc', :'quilmes');
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'tec_b', :'emp_b', pruebas.rol(:'emp_b', 'Técnico'));

-- OT en Quilmes (no es local del supervisor): una de tec1 y otra de tec2. Pedido de tec1 y uno de la OT de tec1.
set local session_replication_role = replica;
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado) values (:'emp_a', 801, :'quilmes', 'Heladera', 'asignada')
  returning id as ot1 \gset
insert into public.ordenes_trabajo (empresa_id, numero, local_id, titulo, estado) values (:'emp_a', 802, :'quilmes', 'Horno', 'asignada')
  returning id as ot2 \gset
insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (:'emp_a', :'ot1', :'tec1', true), (:'emp_a', :'ot2', :'tec2', true);
insert into public.tickets (empresa_id, numero, local_id, titulo, creado_por) values (:'emp_a', 1, :'quilmes', 'Pedido de tec1', :'tec1');
insert into public.tickets (empresa_id, numero, local_id, titulo, creado_por, ot_id, estado)
  values (:'emp_a', 2, :'quilmes', 'Pedido de la OT', :'enc', :'ot1', 'convertido_en_ot');
insert into public.tickets (empresa_id, numero, local_id, titulo, creado_por) values (:'emp_a', 3, :'quilmes', 'Pedido ajeno', :'enc');
set local session_replication_role = origin;

-- Sin técnicos a cargo: no ve nada de Quilmes.
select pruebas.como(:'regional');
set local role authenticated;
select is((select count(*)::int from public.ordenes_trabajo), 0, 'Sin técnicos a cargo, el supervisor no ve OT de otros locales');
select is((select count(*)::int from public.tickets), 0, 'Ni pedidos de otros locales');
select is((select count(*)::int from public.tecnicos_empresa(:'emp_a')), 0, 'Ni técnicos en la lista');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s, array[%L]::uuid[]) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg', :'tec1'),
  '42501', null, 'El supervisor no se elige técnicos a sí mismo');
select throws_ok(format($$ insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (%L, %L, %L) $$, :'emp_a', :'m_reg', :'tec1'),
  '42501', null, 'Ni escribiendo en la tabla');
reset role;

-- El administrador se los elige desde Personal (guardar_membresia).
select pruebas.como(:'admin_a');
set local role authenticated;
select lives_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s, array[%L]::uuid[]) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg', :'tec1'),
  'El administrador le asigna un técnico a cargo al supervisor');
select is((select tecnicos from public.usuarios_empresa(:'emp_a') where usuario_id = :'regional'), array[:'tec1'::uuid],
  'Personal muestra el técnico a cargo');
select is((select locales from public.usuarios_empresa(:'emp_a') where usuario_id = :'regional'), array[:'palermo'::uuid],
  'Y los locales siguen iguales');
select is((select array_agg(local_id order by local_id) from public.tecnico_locales where usuario_id = :'tec1'), array[:'palermo'::uuid],
  'El técnico arranca con los locales de su supervisor');
select lives_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg'),
  'Guardar sin técnicos (null) no los toca');
select is((select count(*)::int from public.membresia_tecnicos where membresia_id = :'m_reg'), 1, 'Sigue con su técnico');
select lives_ok(format($$ select public.guardar_perfil_tecnico(%L, %L, '{}', array[%L]::uuid[]) $$, :'emp_a', :'tec1', :'quilmes'),
  'Después se le editan los locales al técnico');
select is((select array_agg(local_id) from public.tecnico_locales where usuario_id = :'tec1'), array[:'quilmes'::uuid],
  'Y quedan los que se eligieron');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s, array[%L]::uuid[]) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg', :'tec_b'),
  '22023', null, 'No se elige un técnico de otra empresa');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s, array[%L]::uuid[]) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg', :'enc'),
  '22023', null, 'Ni a alguien que no es técnico');
select throws_ok(format($$ select public.guardar_membresia(%L, %L, array[%L]::uuid[], true, %s, array[%L]::uuid[]) $$,
  :'m_reg', pruebas.rol(:'emp_a', 'Coordinador regional'), :'palermo', :'v_reg', :'regional'),
  '22023', null, 'Ni a la misma persona');
reset role;

-- El supervisor ve lo de su técnico, aunque sea de otro local.
select pruebas.como(:'regional');
set local role authenticated;
select results_eq($$ select numero from public.ordenes_trabajo order by numero $$, $$ values (801::bigint) $$,
  'Ve la OT de su técnico en otro local, no la del otro técnico');
select is((select count(*)::int from public.ot_tecnicos), 1, 'Y quién está asignado');
select results_eq($$ select titulo from public.tickets order by numero $$, $$ values ('Pedido de tec1'), ('Pedido de la OT') $$,
  'Ve los pedidos de su técnico y los de su OT, no el ajeno');
select results_eq(format($$ select id from public.tecnicos_empresa(%L) $$, :'emp_a'), format($$ values (%L::uuid) $$, :'tec1'),
  'En la lista de técnicos (Agenda) aparece su técnico');
select results_eq(format($$ select * from public.mis_tecnicos_a_cargo(%L) $$, :'emp_a'), format($$ values (%L::uuid) $$, :'tec1'),
  'Sabe cuáles son sus técnicos');
select results_eq($$ select nombre from public.locales order by nombre $$, $$ values ('Palermo'), ('Quilmes') $$,
  'Ve el nombre del local donde su técnico tiene una OT');
select ok(not privado.puede_en_ot('ordenes.ejecutar', :'ot1'), 'Ver no es ejecutar: la OT de su técnico no la ejecuta');
select ok(privado.tiene_permiso('agenda.ver', :'emp_a', :'palermo'), 'El supervisor tiene la Agenda de sus locales');
reset role;

-- El técnico (alcance propio) no gana nada; otra empresa tampoco.
select pruebas.como(:'tec2');
set local role authenticated;
select results_eq($$ select numero from public.ordenes_trabajo $$, $$ values (802::bigint) $$, 'El técnico solo ve lo suyo');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.membresia_tecnicos), 0, 'Otra empresa no ve los técnicos a cargo');
reset role;

select * from finish();
rollback;
