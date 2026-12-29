begin;
\ir ../helpers/comunes.psql
select no_plan();

-- ADR 164: proveedores. Quién los carga, a quién se los habilita, asignarlos a una OT, terminar y aislamiento.
select pruebas.crear_usuario('super@gior.test', true) as super \gset
select pruebas.crear_usuario('admin.a@a.test') as admin_a \gset
select pruebas.crear_usuario('admin.b@b.test') as admin_b \gset
select pruebas.crear_usuario('coord@a.test') as coord \gset
select pruebas.crear_usuario('sup@a.test') as sup \gset
select pruebas.crear_usuario('enc@a.test') as enc \gset
select pruebas.crear_usuario('juan@a.test') as juan \gset
select pruebas.como(:'super');
set local role authenticated;
select public.crear_empresa('Empresa A', :'admin_a') as emp_a \gset
select public.crear_empresa('Empresa B', :'admin_b') as emp_b \gset
reset role;
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Palermo') returning id as palermo \gset
insert into public.locales (empresa_id, nombre) values (:'emp_a', 'Lejos') returning id as lejos \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_a', 'Destapes de prueba') returning id as destapes \gset
insert into public.areas_gestion (empresa_id, nombre) values (:'emp_b', 'Ajena de prueba') returning id as ajena \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values
  (:'coord', :'emp_a', pruebas.rol(:'emp_a', 'Jefe de área')),
  (:'juan', :'emp_a', pruebas.rol(:'emp_a', 'Técnico'));
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'sup', :'emp_a', pruebas.rol(:'emp_a', 'Coordinador regional')) returning id as m_sup \gset
insert into public.membresias (usuario_id, empresa_id, rol_id) values (:'enc', :'emp_a', pruebas.rol(:'emp_a', 'Encargado de local')) returning id as m_enc \gset
insert into public.membresia_locales (membresia_id, local_id) values (:'m_sup', :'palermo'), (:'m_enc', :'palermo');

-- ---- La lista
select pruebas.como(:'coord');
set local role authenticated;
select public.guardar_proveedor(:'emp_a', null, 'Destapes Ya', '11 5555-1000', null, array[:'destapes']::uuid[], true, true, null) as habil \gset
select public.guardar_proveedor(:'emp_a', null, 'Frío Total', '11 5555-2000', 'Solo cámaras', array[:'destapes']::uuid[], false, true, null) as nohab \gset
select throws_ok(format($$ select public.guardar_proveedor(%L, null, 'destapes ya', '11 5555-1000', null, array[%L]::uuid[], false, true, null) $$, :'emp_a', :'destapes'), '23505', null, 'No repite el nombre');
select throws_ok(format($$ select public.guardar_proveedor(%L, null, 'Otro', '11 5555-1000', null, '{}', false, true, null) $$, :'emp_a'), '22023', 'Elegí al menos una especialidad.', 'Pide especialidad');
select throws_ok(format($$ select public.guardar_proveedor(%L, null, 'Otro', '11 5555-1000', null, array[%L]::uuid[], false, true, null) $$, :'emp_a', :'ajena'), '22023', null, 'La especialidad es de la empresa');
select throws_ok(format($$ select public.guardar_proveedor(%L, null, 'Otro', 'no sé', null, array[%L]::uuid[], false, true, null) $$, :'emp_a', :'destapes'), '23514', null, 'Pide un teléfono');
select throws_ok(format($$ select public.guardar_proveedor(%L, %L, 'Frío', '11 5555-2000', null, array[%L]::uuid[], false, true, 9) $$, :'emp_a', :'nohab', :'destapes'), '40001', null, 'No pisa lo que cambió otro');
select throws_ok(format($$ insert into public.proveedores (empresa_id, nombre, telefono) values (%L, 'Directo', '1155551000') $$, :'emp_a'), '42501', null, 'Solo con la función');
select is((select count(*)::int from public.proveedores), 2, 'El jefe de área ve todos');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select is((select string_agg(nombre, ',') from public.proveedores), 'Destapes Ya', 'El supervisor ve solo los habilitados');
select is((select count(*)::int from public.proveedor_especialidades), 1, 'Y sus especialidades');
select throws_ok(format($$ select public.guardar_proveedor(%L, null, 'Mío', '11 5555-1000', null, array[%L]::uuid[], true, true, null) $$, :'emp_a', :'destapes'), '42501', null, 'Pero no carga ni habilita');
reset role;
select pruebas.como(:'juan');
set local role authenticated;
select is((select count(*)::int from public.proveedores), 0, 'El técnico no ve la lista');
reset role;
select pruebas.como(:'enc');
set local role authenticated;
select is((select count(*)::int from public.proveedores), 0, 'El encargado de local tampoco');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.proveedores), 0, 'Otra empresa no ve nada');
select throws_ok(format($$ select public.guardar_proveedor(%L, %L, 'Robado', '11 5555-1000', null, array[%L]::uuid[], true, true, 1) $$, :'emp_b', :'nohab', :'ajena'), '42501', null, 'Ni cambia uno ajeno');
reset role;

-- ---- Asignar
insert into public.ordenes_trabajo (empresa_id, local_id, titulo) values (:'emp_a', :'palermo', 'Cloaca tapada') returning id as ot \gset
insert into public.ordenes_trabajo (empresa_id, local_id, titulo) values (:'emp_a', :'lejos', 'Otra') returning id as ot_lejos \gset
select pruebas.como(:'admin_a');
insert into public.formularios (empresa_id, nombre, borrador) values (:'emp_a', 'Control', '{"version_esquema":1,"secciones":[{"id":"s1","titulo":"G","campos":[{"id":"c1","tipo":"si_no","etiqueta":"¿Anda?","obligatorio":true,"config":{}}]}]}') returning id as frm \gset
select public.publicar_formulario(:'frm', 1);
select id as ver from public.formulario_versiones where formulario_id = :'frm' \gset
select pruebas.como(:'enc');
set local role authenticated;
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 1) $$, :'ot', :'habil'), '42501', null, 'El encargado de local no asigna');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 1) $$, :'ot', :'nohab'), '42501', 'El jefe de área no habilitó a ese proveedor para que lo asignes.', 'El supervisor no asigna uno sin habilitar');
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 1) $$, :'ot_lejos', :'habil'), '42501', null, 'Ni en un local que no es suyo');
select is(public.asignar_proveedor_ot(:'ot', :'habil', 'Hace falta la máquina', 1), 2, 'Asigna uno habilitado');
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'asignada', 'La OT queda asignada sin técnico');
select is((select texto from public.ot_comentarios where ot_id = :'ot'), 'Lo hace un proveedor: Destapes Ya. Hace falta la máquina', 'Queda contado en los comentarios');
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 2) $$, :'ot', :'habil'), '22023', null, 'No lo asigna dos veces');
select throws_ok(format($$ select public.terminar_proveedor_ot(%L, '', 2) $$, :'ot'), '22023', null, 'Para terminar hay que contar qué se hizo');
select is(public.asignar_proveedor_ot(:'ot', null, null, 2), 3, 'Lo quita');
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'nueva', 'Y sin nadie vuelve a nueva');
reset role;

select pruebas.como(:'coord');
set local role authenticated;
select is(public.asignar_proveedor_ot(:'ot', :'nohab', null, 3), 4, 'El jefe de área asigna cualquiera');
select is(public.asignar_tecnicos_ot(:'ot', array[:'juan']::uuid[], null, 4), 5, 'Puede haber técnico y proveedor');
select is(public.asignar_tecnicos_ot(:'ot', '{}', null, 5), 6, 'Y sacar al técnico');
select is((select estado::text from public.ordenes_trabajo where id = :'ot'), 'asignada', 'Con proveedor sigue asignada');
select throws_ok(format($$ update public.ot_proveedores set motivo = 'x' where ot_id = %L $$, :'ot'), '42501', null, 'La asignación no se toca a mano');
reset role;
select pruebas.como(:'sup');
set local role authenticated;
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 6) $$, :'ot', :'habil'), '42501', null, 'El supervisor no cambia al que eligió el jefe de área');
select is((select nombre from public.ot_proveedores where ot_id = :'ot' and quitado_en is null), 'Frío Total', 'Pero ve quién va');
reset role;
select pruebas.como(:'admin_b');
set local role authenticated;
select is((select count(*)::int from public.ot_proveedores), 0, 'Otra empresa no ve las asignaciones');
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, %L, null, 6) $$, :'ot', :'habil'), '42501', null, 'Ni las cambia');
reset role;

-- ---- Terminar: los formularios del técnico no lo frenan; sin proveedor, sí
insert into public.ot_formularios (empresa_id, ot_id, formulario_id, formulario_version_id) values (:'emp_a', :'ot', :'frm', :'ver');
select pruebas.como(:'sup');
set local role authenticated;
select is(public.terminar_proveedor_ot(:'ot', 'Destaparon con máquina', 6), 7, 'El supervisor registra que terminó');
select is((select motivo from public.ot_historial where ot_id = :'ot' and estado_nuevo = 'finalizada'), 'Proveedor Frío Total: Destaparon con máquina', 'Con lo que se hizo');
select throws_ok(format($$ select public.asignar_proveedor_ot(%L, null, null, 7) $$, :'ot'), '22023', null, 'Terminada, no se cambia el proveedor');
select throws_ok(format($$ select public.cambiar_estado_ot(%L, 'validada', null, 7) $$, :'ot'), '42501', null, 'Validar sigue siendo de el jefe de área');
reset role;
select pruebas.como(:'coord');
set local role authenticated;
select is(public.cambiar_estado_ot(:'ot', 'devuelta', 'Quedó perdiendo', 7), 8, 'El jefe de área la devuelve');
select is(public.terminar_proveedor_ot(:'ot', 'Volvió y lo arregló', 8), 9, 'El proveedor vuelve y termina');
select is(public.cambiar_estado_ot(:'ot', 'validada', null, 9), 10, 'Y se valida');
select throws_ok(format($$ select public.terminar_proveedor_ot(%L, 'Nada', 1) $$, :'ot_lejos'), '22023', 'La OT no tiene proveedor.', 'Sin proveedor no se termina por acá');
reset role;
select is(coalesce(current_setting('app.termina_proveedor', true), ''), '', 'La excepción de los formularios no queda prendida');

select * from finish();
rollback;
