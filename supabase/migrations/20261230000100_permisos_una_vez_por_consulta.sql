-- ADR 176: los permisos se calculan una vez por consulta y no una vez por fila.
-- Nadie ve ni más ni menos que antes: las reglas dicen lo mismo, escritas como conjuntos ("la empresa está entre
-- las que ves enteras", "el local está entre los tuyos"). La prueba 107 compara cada regla con privado.tiene_permiso.
-- Solo cambian las reglas de lectura; las de escritura y las funciones siguen usando privado.tiene_permiso.

-- El permiso y su alcance en cada empresa de quien consulta (misma regla que privado.alcance_actual, sin superadmin).
create or replace function privado.mis_alcances(p_permiso text)
returns table (membresia_id uuid, empresa_id uuid, alcance public.alcance_permiso)
language sql stable security definer rows 2
set search_path = ''
as $$
  select m.id, m.empresa_id, rp.alcance
  from public.membresias m
  join public.usuarios u      on u.id = m.usuario_id and u.activo
  join public.roles r         on r.id = m.rol_id and r.activo
  join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = p_permiso
  join public.empresas e      on e.id = m.empresa_id and e.activo
  where m.usuario_id = (select auth.uid()) and m.activo;
$$;

-- Empresas donde el permiso vale para toda la empresa.
create or replace function privado.empresas_con(p_permiso text)
returns setof uuid
language sql stable security definer rows 2
set search_path = ''
as $$
  select e.id from public.empresas e where (select privado.es_superadmin())
  union
  select a.empresa_id from privado.mis_alcances(p_permiso) a where a.alcance = 'empresa';
$$;

-- Empresas donde tiene el permiso, con cualquier alcance (para lo propio).
create or replace function privado.empresas_con_alguno(p_permiso text)
returns setof uuid
language sql stable security definer rows 2
set search_path = ''
as $$
  select a.empresa_id from privado.mis_alcances(p_permiso) a;
$$;

-- Empresas de las que es miembro (misma regla que privado.es_miembro).
create or replace function privado.mis_empresas()
returns setof uuid
language sql stable security definer rows 2
set search_path = ''
as $$
  select e.id from public.empresas e where (select privado.es_superadmin())
  union
  select m.empresa_id from public.membresias m where m.usuario_id = (select auth.uid()) and m.activo;
$$;

-- Técnicos a cargo de quien consulta. Con permiso: solo donde lo tiene con alcance por local.
create or replace function privado.tecnicos_a_cargo(p_permiso text default null)
returns table (empresa_id uuid, tecnico_id uuid)
language sql stable security definer rows 20
set search_path = ''
as $$
  select mt.empresa_id, mt.tecnico_id
  from public.membresias m
  join public.membresia_tecnicos mt on mt.membresia_id = m.id
  where m.usuario_id = (select auth.uid()) and m.activo
    and (p_permiso is null or mt.empresa_id in (
      select a.empresa_id from privado.mis_alcances(p_permiso) a where a.alcance = 'locales_asignados'));
$$;

-- Locales asignados donde vale el permiso.
create or replace function privado.locales_con(p_permiso text)
returns setof uuid
language sql stable security definer rows 20
set search_path = ''
as $$
  select ml.local_id
  from privado.mis_alcances(p_permiso) a
  join public.membresia_locales ml on ml.membresia_id = a.membresia_id
  where a.alcance = 'locales_asignados';
$$;

-- OT de los técnicos a cargo.
create or replace function privado.ots_a_cargo(p_permiso text)
returns setof uuid
language sql stable security definer rows 1000
set search_path = ''
as $$
  select distinct t.ot_id
  from privado.tecnicos_a_cargo(p_permiso) c
  join public.ot_tecnicos t on t.usuario_id = c.tecnico_id and t.empresa_id = c.empresa_id;
$$;

-- Locales donde los técnicos a cargo tienen alguna OT (ADR 132).
create or replace function privado.locales_a_cargo(p_permiso text)
returns setof uuid
language sql stable security definer rows 100
set search_path = ''
as $$
  select distinct o.local_id
  from privado.tecnicos_a_cargo(p_permiso) c
  join public.ot_tecnicos t on t.usuario_id = c.tecnico_id and t.empresa_id = c.empresa_id
  join public.ordenes_trabajo o on o.id = t.ot_id;
$$;

-- OT propias (asignadas a quien consulta) y de los técnicos a cargo.
create or replace function privado.ots_con(p_permiso text)
returns setof uuid
language sql stable security definer rows 1000
set search_path = ''
as $$
  select t.ot_id from public.ot_tecnicos t
  where t.usuario_id = (select auth.uid()) and t.empresa_id in (select privado.empresas_con_alguno(p_permiso))
  union
  select privado.ots_a_cargo(p_permiso);
$$;

-- Personas que ve por administrar usuarios (misma regla que privado.puede_ver_usuario, sin la propia).
create or replace function privado.usuarios_visibles()
returns setof uuid
language sql stable security definer rows 100
set search_path = ''
as $$
  select u.id from public.usuarios u where (select privado.es_superadmin())
  union
  select m.usuario_id from public.membresias m where m.empresa_id in (select privado.empresas_con('usuarios.ver'));
$$;

-- Los permisos de quien entra al panel o a la app, en una sola consulta (se pide en cada pantalla).
create or replace function public.mis_permisos(p_empresa uuid)
returns table (permiso text, alcance public.alcance_permiso)
language sql stable security definer
set search_path = ''
as $$
  select p.codigo, 'empresa'::public.alcance_permiso
  from public.permisos p
  where (select privado.es_superadmin())
  union all
  select rp.permiso_codigo, rp.alcance
  from public.membresias m
  join public.usuarios u      on u.id = m.usuario_id and u.activo
  join public.roles r         on r.id = m.rol_id and r.activo
  join public.rol_permisos rp on rp.rol_id = r.id
  join public.empresas e      on e.id = m.empresa_id and e.activo
  where m.usuario_id = (select auth.uid()) and m.empresa_id = p_empresa and m.activo
    and not (select privado.es_superadmin())
  order by 1;
$$;

-- Reglas de lectura.
alter policy area_solicitud_miembros_ver on public.area_solicitud_miembros using (
  empresa_id in (select privado.mis_empresas())
);

alter policy areas_ver on public.areas_gestion using (
  empresa_id in (select privado.mis_empresas())
);

alter policy areas_solicitud_ver on public.areas_solicitud using (
  empresa_id in (select privado.mis_empresas())
);

alter policy articulos_ver on public.articulos using (
  empresa_id in (select privado.empresas_con('stock.ver'))
  or empresa_id in (select privado.empresas_con('articulos.administrar'))
);

alter policy asignaciones_herr_ver on public.asignaciones_herramienta using (
  (empresa_id in (select privado.empresas_con('herramientas.ver'))
  or privado.tiene_permiso('herramientas.ver', empresa_id, local_id, tecnico_id))
  or empresa_id in (select privado.empresas_con('herramientas.administrar'))
);

alter policy auditoria_ver on public.auditoria using (
  privado.es_superadmin() or empresa_id in (select privado.empresas_con('auditoria.ver'))
);

alter policy items_ver on public.auditoria_items using (
  privado.ve_respuesta_auditoria(respuesta_id)
  or ((prestada_a = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
);

alter policy programas_ver on public.auditoria_programas using (
  empresa_id in (select privado.empresas_con('herramientas.auditar'))
);

alter policy auditorias_ver on public.auditorias_herramienta using (
  (empresa_id in (select privado.empresas_con('herramientas.auditar'))
  or empresa_id in (select privado.empresas_con('herramientas.administrar')))
  or (exists (select 1 from public.auditoria_respuestas r where ((r.auditoria_id = auditorias_herramienta.id) and (r.tecnico_id = (select auth.uid())))))
);

alter policy cierres_ot_ver on public.cierres_ot using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy config_despacho_ver on public.config_despacho using (
  empresa_id in (select privado.empresas_con('configuracion.administrar'))
  or empresa_id in (select privado.empresas_con('ordenes.asignar'))
  or empresa_id in (select privado.empresas_con('tickets.gestionar'))
);

alter policy config_seguimiento_ver on public.config_seguimiento using (
  empresa_id in (select privado.empresas_con('configuracion.administrar'))
  or empresa_id in (select privado.empresas_con('tecnicos.consultar_ubicacion'))
  or (empresa_id in (select privado.empresas_con('ordenes.ejecutar'))
  or privado.tiene_permiso('ordenes.ejecutar', empresa_id, null, (select auth.uid())))
);

alter policy conformidades_ver on public.conformidades using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
  or (empresa_id in (select privado.empresas_con('tickets.firmar_conformidad'))
  or privado.tiene_permiso('tickets.firmar_conformidad', empresa_id, local_id))
);

alter policy depositos_ver on public.depositos using (
  empresa_id in (select privado.empresas_con('stock.ver'))
  or empresa_id in (select privado.empresas_con('articulos.administrar'))
);

alter policy dispositivos_push_propios on public.dispositivos_push using (
  (usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas())
);

alter policy documentos_ver on public.documentos using (
  (empresa_id in (select privado.empresas_con('documentos.ver'))
  or privado.tiene_permiso('documentos.ver', empresa_id, local_id))
  or empresa_id in (select privado.empresas_con('documentos.administrar'))
);

alter policy empresas_ver on public.empresas using (
  id in (select privado.mis_empresas())
);

alter policy entrega_recepciones_ver on public.entrega_recepciones using (
  (empresa_id in (select privado.empresas_con('entregas.ver'))
  or privado.tiene_permiso('entregas.ver', empresa_id, null, tecnico_id))
  or empresa_id in (select privado.empresas_con('entregas.registrar'))
);

alter policy entregas_prog_ver on public.entregas_programadas using (
  (empresa_id in (select privado.empresas_con('entregas.ver'))
  or privado.tiene_permiso('entregas.ver', empresa_id, null, tecnico_id))
  or empresa_id in (select privado.empresas_con('entregas.registrar'))
);

alter policy equipo_etiquetas_ver on public.equipo_etiquetas using (
  empresa_id in (select privado.empresas_con('equipos.ver'))
  or privado.tiene_permiso('equipos.ver', empresa_id, (select e.local_id from public.equipos e where (e.id = equipo_etiquetas.equipo_id)))
);

alter policy traslados_ver on public.equipo_traslados using (
  (empresa_id in (select privado.empresas_con('equipos.ver'))
  or privado.tiene_permiso('equipos.ver', empresa_id, local_origen_id))
  or (empresa_id in (select privado.empresas_con('equipos.ver'))
  or privado.tiene_permiso('equipos.ver', empresa_id, local_destino_id))
);

alter policy equipos_ver on public.equipos using (
  empresa_id in (select privado.empresas_con('equipos.ver'))
  or local_id in (select privado.locales_con('equipos.ver'))
  or local_id in (select privado.locales_a_cargo('equipos.ver'))
);

alter policy fichas_turno_ver on public.fichas_turno using (
  empresa_id in (select privado.empresas_con('turnos.ver'))
);

alter policy versiones_ver on public.formulario_versiones using (
  empresa_id in (select privado.empresas_con('formularios.ver'))
);

alter policy formularios_ver on public.formularios using (
  empresa_id in (select privado.empresas_con('formularios.ver'))
);

alter policy fotos_perfil_ver on public.fotos_perfil using (
  (empresa_id in (select privado.empresas_con('tecnicos.ver'))
  or empresa_id in (select privado.empresas_con('tecnicos.administrar'))
  or empresa_id in (select privado.empresas_con('ordenes.asignar'))
  or empresa_id in (select privado.empresas_con('turnos.ver'))
  or (usuario_id = (select auth.uid()) and empresa_id in (select privado.mis_empresas()))
  or (empresa_id, usuario_id) in (select * from privado.tecnicos_a_cargo()))
  or empresa_id in (select privado.empresas_con('usuarios.ver'))
);

alter policy herramienta_mov_ver on public.herramienta_movimientos using (
  (empresa_id in (select privado.empresas_con('herramientas.ver'))
  or privado.tiene_permiso('herramientas.ver', empresa_id, null, tecnico_id))
  or empresa_id in (select privado.empresas_con('herramientas.administrar'))
);

alter policy herramientas_ver on public.herramientas using (
  empresa_id in (select privado.empresas_con('herramientas.ver'))
  or empresa_id in (select privado.empresas_con('herramientas.administrar'))
  or privado.tuvo_herramienta(id)
);

alter policy declaradas_ver on public.herramientas_declaradas using (
  (empresa_id in (select privado.empresas_con('herramientas.ver'))
  or privado.tiene_permiso('herramientas.ver', empresa_id, null, tecnico_id))
  or (empresa_id in (select privado.empresas_con('herramientas.auditar'))
  or empresa_id in (select privado.empresas_con('herramientas.administrar')))
);

alter policy invitaciones_ver on public.invitaciones using (
  empresa_id in (select privado.empresas_con('usuarios.ver'))
  or empresa_id in (select privado.empresas_con('usuarios.invitar'))
);

alter policy legajos_ver on public.legajos using (
  (usuario_id = (select auth.uid())) or empresa_id in (select privado.empresas_con('usuarios.ver'))
);

alter policy locales_ver on public.locales using (
  empresa_id in (select privado.empresas_con('locales.ver'))
  or id in (select privado.locales_con('locales.ver'))
  or id in (select privado.locales_a_cargo('locales.ver'))
);

alter policy marcas_locales_ver on public.marcas_locales using (
  empresa_id in (select privado.mis_empresas())
);

alter policy membresia_tecnicos_ver on public.membresia_tecnicos using (
  empresa_id in (select privado.empresas_con('usuarios.ver'))
  or (exists (select 1 from public.membresias m where ((m.id = membresia_tecnicos.membresia_id) and (m.usuario_id = (select auth.uid())))))
);

alter policy membresias_ver on public.membresias using (
  (usuario_id = (select auth.uid())) or empresa_id in (select privado.empresas_con('usuarios.ver'))
);

alter policy notificacion_lecturas_ver on public.notificacion_lecturas using (
  ((usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
  or empresa_id in (select privado.empresas_con('auditoria.ver'))
);

alter policy notificaciones_ver on public.notificaciones using (
  (usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas())
);

alter policy ordenes_ver on public.ordenes_trabajo using (
  empresa_id in (select privado.empresas_con('ordenes.ver'))
  or local_id in (select privado.locales_con('ordenes.ver'))
  or id in (select privado.ots_con('ordenes.ver'))
);

alter policy ot_comentarios_ver on public.ot_comentarios using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id) and ((not interno)
  or (empresa_id in (select privado.empresas_con('ordenes.ver'))
  or privado.tiene_permiso('ordenes.ver', empresa_id, (select o.local_id from public.ordenes_trabajo o where (o.id = ot_comentarios.ot_id)))))
);

alter policy ot_equipos_ver on public.ot_equipos using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy ot_formularios_ver on public.ot_formularios using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy ot_historial_ver on public.ot_historial using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy ot_materiales_usados_ver on public.ot_materiales_usados using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy ot_proveedores_ver on public.ot_proveedores using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy ot_tecnicos_ver on public.ot_tecnicos using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy pedidos_ubicacion_ver on public.pedidos_ubicacion using (
  empresa_id in (select privado.empresas_con('tecnicos.consultar_ubicacion'))
  or ((usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
);

alter policy planes_ver on public.planes_mantenimiento using (
  (empresa_id in (select privado.empresas_con('planes.ver'))
  or privado.tiene_permiso('planes.ver', empresa_id, local_id))
  or empresa_id in (select privado.empresas_con('planes.administrar'))
);

alter policy proveedores_ver on public.proveedores using (
  empresa_id in (select privado.empresas_con('proveedores.administrar'))
  or empresa_id in (select privado.empresas_con('proveedores.asignar'))
  or (para_supervisor and activo and privado.asigna_proveedor_en_sus_locales(empresa_id))
);

alter policy publicaciones_turnos_ver on public.publicaciones_turnos using (
  empresa_id in (select privado.empresas_con('turnos.editar'))
);

alter policy respuestas_ver on public.respuestas_formulario using (
  exists (select 1 from public.ordenes_trabajo o where o.id = ot_id)
);

alter policy roles_ver on public.roles using (
  ((empresa_id is null) and ((select auth.uid()) is not null))
  or empresa_id in (select privado.empresas_con('roles.ver'))
  or empresa_id in (select privado.empresas_con('usuarios.ver'))
  or (exists (select 1 from public.membresias m where ((m.rol_id = roles.id) and (m.usuario_id = (select auth.uid())))))
);

alter policy sitios_ver on public.sitios using (
  empresa_id in (select privado.empresas_con('configuracion.administrar'))
  or empresa_id in (select privado.empresas_con('tecnicos.consultar_ubicacion'))
  or empresa_id in (select privado.empresas_con('stock.ver'))
  or (empresa_id in (select privado.empresas_con('entregas.ver'))
  or privado.tiene_permiso('entregas.ver', empresa_id, null, (select auth.uid())))
);

alter policy solicitud_entregas_ver on public.solicitud_entregas using (
  exists (select 1 from public.solicitudes s where s.id = solicitud_id)
  or empresa_id in (select privado.empresas_con('entregas.ver'))
);

alter policy solicitud_historial_ver on public.solicitud_historial using (
  exists (select 1 from public.solicitudes s where s.id = solicitud_id)
);

alter policy solicitud_items_ver on public.solicitud_items using (
  exists (select 1 from public.solicitudes s where s.id = solicitud_id)
);

alter policy solicitudes_ver on public.solicitudes using (
  (solicitante_id = (select auth.uid()))
  or (para_usuario_id = (select auth.uid()))
  or (empresa_id in (select privado.empresas_con('solicitudes.ver'))
  or privado.tiene_permiso('solicitudes.ver', empresa_id, local_id, para_usuario_id))
);

alter policy stock_movimientos_ver on public.stock_movimientos using (
  empresa_id in (select privado.empresas_con('stock.ver'))
);

alter policy stock_reservas_ver on public.stock_reservas using (
  exists (select 1 from public.solicitudes s where s.id = solicitud_id)
  or empresa_id in (select privado.empresas_con('stock.ver'))
);

alter policy suscripciones_avisos_web_propias on public.suscripciones_avisos_web using (
  (usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas())
);

alter policy tarea_participantes_ver on public.tarea_participantes using (
  empresa_id in (select privado.empresas_con('informe_diario.ver'))
  or privado.tiene_permiso('informe_diario.ver', empresa_id, null, usuario_id)
);

alter policy tareas_diarias_ver on public.tareas_diarias using (
  (empresa_id in (select privado.empresas_con('informe_diario.ver'))
  or privado.tiene_permiso('informe_diario.ver', empresa_id, null, usuario_id))
  or privado.ve_tarea_compartida(id)
);

alter policy tecnico_especialidades_ver on public.tecnico_especialidades using (
  empresa_id in (select privado.empresas_con('tecnicos.ver'))
  or empresa_id in (select privado.empresas_con('tecnicos.administrar'))
  or empresa_id in (select privado.empresas_con('ordenes.asignar'))
  or empresa_id in (select privado.empresas_con('turnos.ver'))
  or (usuario_id = (select auth.uid()) and empresa_id in (select privado.mis_empresas()))
  or (empresa_id, usuario_id) in (select * from privado.tecnicos_a_cargo())
);

alter policy tecnico_locales_ver on public.tecnico_locales using (
  empresa_id in (select privado.empresas_con('tecnicos.ver'))
  or empresa_id in (select privado.empresas_con('tecnicos.administrar'))
  or empresa_id in (select privado.empresas_con('ordenes.asignar'))
  or empresa_id in (select privado.empresas_con('turnos.ver'))
  or (usuario_id = (select auth.uid()) and empresa_id in (select privado.mis_empresas()))
  or (empresa_id, usuario_id) in (select * from privado.tecnicos_a_cargo())
);

alter policy terminos_ver on public.terminos_aceptaciones using (
  ((usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
  or empresa_id in (select privado.empresas_con('usuarios.ver'))
);

alter policy tickets_ver on public.tickets using (
  empresa_id in (select privado.empresas_con('tickets.ver'))
  or local_id in (select privado.locales_con('tickets.ver'))
  or (creado_por = (select auth.uid()) and empresa_id in (select privado.empresas_con_alguno('tickets.ver')))
  or (empresa_id, creado_por) in (select * from privado.tecnicos_a_cargo('tickets.ver'))
  or ot_id in (select privado.ots_a_cargo('tickets.ver'))
);

alter policy tipos_equipo_ver on public.tipos_equipo using (
  empresa_id in (select privado.mis_empresas())
);

alter policy tipos_solicitud_ver on public.tipos_solicitud using (
  empresa_id in (select privado.mis_empresas())
);

alter policy turnos_ver on public.turnos using (
  empresa_id in (select privado.empresas_con('turnos.ver'))
  or empresa_id in (select privado.empresas_con('turnos.editar'))
);

alter policy turnos_publicados_ver on public.turnos_publicados using (
  empresa_id in (select privado.empresas_con('turnos.ver'))
  or privado.tiene_permiso('turnos.ver', empresa_id, null, usuario_id)
);

alter policy ubicaciones_ver on public.ubicaciones_tecnico using (
  empresa_id in (select privado.empresas_con('tecnicos.consultar_ubicacion'))
  or ((usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
);

alter policy usuarios_ver on public.usuarios using (
  id = (select auth.uid()) or id in (select privado.usuarios_visibles())
);

alter policy vehiculo_entregas_ver on public.vehiculo_entregas using (
  empresa_id in (select privado.empresas_con('vehiculos.administrar'))
  or (empresa_id in (select privado.empresas_con('cuadrillas.gestionar'))
  or privado.tiene_permiso('cuadrillas.gestionar', empresa_id, null, usuario_id))
  or ((anterior_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
);

alter policy vehiculo_eventos_ver on public.vehiculo_eventos using (
  empresa_id in (select privado.empresas_con('vehiculos.administrar'))
);

alter policy vehiculo_multas_ver on public.vehiculo_multas using (
  empresa_id in (select privado.empresas_con('vehiculos.administrar'))
  or ((usuario_id = (select auth.uid())) and (not anulada) and empresa_id in (select privado.mis_empresas()))
);

alter policy vehiculo_reglas_ver on public.vehiculo_reglas using (
  empresa_id in (select privado.empresas_con('vehiculos.administrar'))
);

alter policy vehiculos_ver on public.vehiculos using (
  empresa_id in (select privado.empresas_con('vehiculos.administrar'))
  or (empresa_id in (select privado.empresas_con('cuadrillas.gestionar'))
  or privado.tiene_permiso('cuadrillas.gestionar', empresa_id, null, (select auth.uid())))
);

alter policy visitas_local_ver on public.visitas_local using (
  empresa_id in (select privado.empresas_con('tecnicos.consultar_ubicacion'))
  or (empresa_id in (select privado.empresas_con('visitas.auditar'))
  or privado.tiene_permiso('visitas.auditar', empresa_id, local_id))
  or ((usuario_id = (select auth.uid())) and empresa_id in (select privado.mis_empresas()))
);
