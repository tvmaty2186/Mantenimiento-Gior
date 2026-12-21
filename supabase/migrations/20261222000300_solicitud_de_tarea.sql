-- =====================================================================================
-- La solicitud pedida desde una tarea propia queda unida a esa tarea (ADR 151).
-- · solicitudes.tarea_id: la tarea del informe diario de la que salió (si se borra la tarea, queda sin tarea).
-- · crear_solicitud_de_tarea(): crea el pedido como crear_solicitud() y lo une a la tarea, que tiene que ser de
--   quien pide y de la misma empresa.
-- · informe_diario(): cada solicitud trae su tarea; las de una tarea del día salen en ese día.
-- =====================================================================================

alter table public.solicitudes
  add column tarea_id uuid references public.tareas_diarias(id) on delete set null;
create index solicitudes_tarea on public.solicitudes (tarea_id) where tarea_id is not null;

create or replace function public.crear_solicitud_de_tarea(
  p_empresa uuid, p_tarea uuid, p_categoria public.categoria_solicitud,
  p_urgente boolean, p_motivo text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.tareas_diarias t
                 where t.id = p_tarea and t.empresa_id = p_empresa and t.usuario_id = auth.uid()) then
    raise exception 'Esa tarea no es tuya.' using errcode = '42501';
  end if;
  v_id := public.crear_solicitud(p_empresa, p_categoria, null, null, null, p_urgente, p_motivo, p_items);
  update public.solicitudes set tarea_id = p_tarea where id = v_id;
  return v_id;
end;
$$;
revoke all on function public.crear_solicitud_de_tarea(uuid, uuid, public.categoria_solicitud, boolean, text, jsonb) from public, anon;
grant execute on function public.crear_solicitud_de_tarea(uuid, uuid, public.categoria_solicitud, boolean, text, jsonb) to authenticated;

create or replace function public.informe_diario(p_empresa uuid, p_usuario uuid, p_fecha date)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
begin
  if not privado.tiene_permiso('informe_diario.ver', p_empresa, null, p_usuario) then
    raise exception 'No tenés permiso para ver este informe.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'fecha', p_fecha,
    'tecnico', (select coalesce(nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre')
                from public.usuarios u where u.id = p_usuario),
    'tareas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'local_id', t.local_id, 'local', l.nombre, 'lugar', t.lugar,
               'descripcion', t.descripcion, 'version', t.version, 'creado_en', t.creado_en,
               'materiales', t.materiales) order by t.creado_en)
      from public.tareas_diarias t
      left join public.locales l on l.id = t.local_id
      where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = p_fecha), '[]'::jsonb),
    'ordenes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'numero', o.numero, 'titulo', o.titulo, 'tipo', o.tipo, 'origen', o.origen,
               'estado', o.estado, 'local', l.nombre, 'de_ticket', o.ticket_id is not null,
               'programada_para', o.programada_para, 'iniciada_en', o.iniciada_en, 'finalizada_en', o.finalizada_en)
             order by coalesce(o.iniciada_en, o.programada_para, o.creado_en))
      from public.ordenes_trabajo o
      join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = p_usuario
      left join public.locales l on l.id = o.local_id
      where o.empresa_id = p_empresa
        and ((o.programada_para at time zone v_tz)::date = p_fecha
          or (o.iniciada_en at time zone v_tz)::date = p_fecha
          or (o.finalizada_en at time zone v_tz)::date = p_fecha
          or exists (select 1 from public.ot_historial h
                     where h.ot_id = o.id and h.creado_por = p_usuario and (h.creado_en at time zone v_tz)::date = p_fecha))),
      '[]'::jsonb),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', v.tipo, 'local_id', v.local_id, 'local', l.nombre,
               'registrada_en', v.registrada_en, 'origen', v.origen)
             order by v.registrada_en, v.recibida_en)
      from public.visitas_local v
      left join public.locales l on l.id = v.local_id
      where v.empresa_id = p_empresa and v.usuario_id = p_usuario and (v.registrada_en at time zone v_tz)::date = p_fecha),
      '[]'::jsonb),
    -- Lo usado ese día: en las OT que cerró (ADR 149) y en sus tareas propias.
    'materiales', coalesce((
      select jsonb_agg(jsonb_build_object('descripcion', m.descripcion, 'unidad', m.unidad, 'cantidad', m.cantidad,
               'ot_id', m.ot_id, 'ot_numero', m.ot_numero, 'tarea', m.tarea, 'local', m.local, 'hora', m.hora)
             order by m.hora, m.orden)
      from (
        select u.descripcion, u.unidad, u.cantidad, o.id as ot_id, o.numero as ot_numero, null::text as tarea,
               l.nombre as local, c.creado_en as hora, u.orden::integer as orden
        from public.cierres_ot c
        join public.ot_materiales_usados u on u.cierre_id = c.id
        join public.ordenes_trabajo o on o.id = c.ot_id
        left join public.locales l on l.id = o.local_id
        where c.empresa_id = p_empresa and c.tecnico_id = p_usuario and (c.creado_en at time zone v_tz)::date = p_fecha
        union all
        select x.value ->> 'descripcion', x.value ->> 'unidad', (x.value ->> 'cantidad')::numeric, null, null,
               t.descripcion, coalesce(l.nombre, t.lugar), t.creado_en, x.ordinality::integer
        from public.tareas_diarias t
        cross join lateral jsonb_array_elements(t.materiales) with ordinality x
        left join public.locales l on l.id = t.local_id
        where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = p_fecha
      ) m), '[]'::jsonb),
    -- Lo que pidió (o se pidió para él) ese día, con la tarea propia de la que salió (ADR 151).
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'numero', s.numero, 'categoria', s.categoria, 'estado', s.estado,
               'motivo', s.motivo, 'urgente', s.urgente, 'creado_en', s.creado_en, 'ot_numero', o.numero,
               'tarea_id', s.tarea_id, 'tarea', td.descripcion,
               'detalle', (select string_agg(concat(replace(rtrim(rtrim(i.cantidad::text, '0'), '.'), '.', ','), ' ', i.unidad, ' ', i.descripcion), ', '
                                             order by i.orden)
                           from public.solicitud_items i where i.solicitud_id = s.id))
             order by s.creado_en)
      from public.solicitudes s
      left join public.ordenes_trabajo o on o.id = s.ot_id
      left join public.tareas_diarias td on td.id = s.tarea_id
      where s.empresa_id = p_empresa
        and (s.solicitante_id = p_usuario or s.para_usuario_id = p_usuario)
        and ((s.creado_en at time zone v_tz)::date = p_fecha
          -- La pedida desde una tarea de este día (por ejemplo, cargada al día siguiente) también es de este día.
          or (td.fecha = p_fecha and td.usuario_id = p_usuario))), '[]'::jsonb));
end;
$$;
revoke all on function public.informe_diario(uuid, uuid, date) from public, anon;
grant execute on function public.informe_diario(uuid, uuid, date) to authenticated;
