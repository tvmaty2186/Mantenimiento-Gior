begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 165: el supervisor regional asigna a sus técnicos a cargo en sus locales, y le avisa cuando entra una OT.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('sup@a.test') as sup \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.crear_usuario('maria@a.test') as maria \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Lejos') returning id as lejos \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico')),
  (:'maria', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')) returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_sup', :'palermo'), (:'m_enc', :'palermo');
insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (:'emp_a', :'m_sup', :'maria');

-- ---- El coordinador crea la OT y la deja sin nadie: le aparece y le avisa al supervisor
select pruebas.como(:'coord');
set local role authenticated;
insert into public.ordenes_trabajo (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'Pierde la canilla') returning id as ot \gset
insert into public.ordenes_trabajo (empresa_id, local_id, titulo) values (:'emp_a', :'lejos', 'Otra') returning id as ot_lejos \gset
insert into public.ordenes_trabajo (empresa_id, local_id, titulo, atencion) values (:'emp_a', :'palermo', 'Se inunda', 'inmediata') returning id as ot_urg \gset
set constraints all immediate;
reset role;
select is((select string_agg(tipo || '|' || titulo, ',') from public.notificaciones where usuario_id = :'sup' and entidad_id = :'ot'),
  'ot.para_asignar|OT nueva en Palermo: Pierde la canilla', 'Al supervisor le llega un solo aviso, para asignar');
select is((select string_agg(tipo, ',') from public.notificaciones where usuario_id = :'sup' and entidad_id = :'ot_urg'), 'ot.inmediata', 'Una urgencia avisa una sola vez');
select is((select string_agg(tipo, ',') from public.notificaciones where usuario_id = :'enc' and entidad_id = :'ot'), 'local.ot_nueva', 'El encargado recibe el de siempre');
select is((select count(*)::int from public.notificaciones where usuario_id = :'sup' and entidad_id = :'ot_lejos'), 0, 'De otro local no le avisa');

-- ---- El supervisor asigna
select pruebas.como(:'sup');
set local role authenticated;
select is((select count(*)::int from public.ordenes_trabajo where id = :'ot'), 1, 'La ve enseguida');
select set_eq(format($$ select id from public.personal_empresa(%L) $$, :'emp_a'), format($$ values (%L::uuid), (%L::uuid) $$, :'sup', :'maria'), 'Para elegir: él y sus técnicos a cargo');
select throws_ok(format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 1) $$, :'ot', :'juan'), '42501', 'Solo podés asignar o sacar a tus técnicos a cargo.', 'No asigna a uno que no es suyo');
select throws_ok(format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 1) $$, :'ot_lejos', :'maria'), '42501', null, 'Ni en un local que no es suyo');
select is((public.ficha_ot_app(:'ot') ->> 'puede_asignar')::boolean, true, 'La app sabe que puede asignar');
select is(public.asignar_tecnicos_ot(:'ot', array[:'maria']::uuid[], null, 1), 2, 'Asigna a la suya');
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'asignada', 'Y queda asignada');
reset role;
select is((select count(*)::int from public.notificaciones where usuario_id = :'maria' and entidad_id = :'ot' and tipo = 'ot.asignada'), 1, 'A la técnica le avisa');

-- ---- Lo que asignó coordinación queda
select pruebas.como(:'coord');
set local role authenticated;
select is(public.asignar_tecnicos_ot(:'ot', array[:'maria', :'juan']::uuid[], :'juan', 2), 3, 'Coordinación suma a otro');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 3) $$, :'ot', :'maria'), '42501', null, 'El supervisor no lo saca');
select is(public.asignar_tecnicos_ot(:'ot', array[:'juan']::uuid[], :'juan', 3), 4, 'Pero sí saca a la suya');
reset role;
select pruebas.como(:'enc');
set local role authenticated;
select throws_ok(format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 4) $$, :'ot', :'maria'), '42501', null, 'El encargado de local no asigna');
select is((select count(*)::int from public.personal_empresa(:'emp_a')), 1, 'Ni ve a los técnicos');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select throws_ok(format($$ select public.asignar_tecnicos_ot(%L, array[%L]::uuid[], null, 4) $$, :'ot', :'maria'), '42501', null, 'Otra empresa tampoco');
reset role;

select * from finish();
rollback;
