-- Los avisos dicen qué pasó en el título: el trabajo y no el número (ADR 161).
-- Abajo, dónde y cuándo; el código va al final. La app los muestra en tarjetas y los separa.

-- Un título largo termina en puntos suspensivos, para que se note que sigue.
CREATE OR REPLACE FUNCTION privado.notificar(p_empresa uuid, p_usuario uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text, p_entidad text DEFAULT NULL::text, p_entidad_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_usuario is null then
    return;
  end if;
  -- Los avisos críticos llegan aunque la persona los haya apagado antes (ADR 130).
  if not privado.aviso_critico(p_tipo) and privado.elige_aviso(p_empresa, p_usuario, p_tipo) is false then
    return;
  end if;
  insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo, cuerpo, enlace, entidad, entidad_id)
  values (p_empresa, p_usuario, p_tipo, case when length(p_titulo) > 80 then left(p_titulo, 79) || '…' else p_titulo end, left(p_cuerpo, 300), p_enlace, p_entidad, p_entidad_id);
  perform privado.emitir_evento('notificacion.creada', 'notificaciones', null, p_empresa,
    jsonb_build_object('usuario_id', p_usuario, 'tipo', p_tipo, 'titulo', left(p_titulo, 80)));
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisar_tecnico_asignado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ot    public.ordenes_trabajo;
  v_loc   text;
  v_dir   text;
  v_cod   text;
  v_local timestamp;
begin
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select nombre, nullif(trim(coalesce(direccion, '')), '') into v_loc, v_dir from public.locales where id = v_ot.local_id;
  v_cod := 'OT-' || lpad(v_ot.numero::text, 6, '0');
  v_local := v_ot.programada_para at time zone 'America/Argentina/Buenos_Aires';
  perform privado.notificar(v_ot.empresa_id, new.usuario_id,
    case when v_ot.atencion = 'inmediata' then 'ot.asignada_urgente' else 'ot.asignada' end,
    case when v_ot.atencion = 'inmediata' then 'Urgente: ' || v_ot.titulo
         else 'Trabajo nuevo: ' || v_ot.titulo end,
    coalesce(left(v_loc, 100), 'Sin local') || coalesce(', ' || left(v_dir, 120), '')
      || case when v_ot.atencion = 'programada' and v_ot.programada_para is not null
              then ' · ' || to_char(v_local, case when v_local::time = time '00:00' then 'DD/MM' else 'DD/MM "a las" HH24:MI' end)
              else '' end
      || ' · ' || v_cod,
    '/admin/ordenes/' || v_ot.id, 'ordenes_trabajo', v_ot.id);
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisos_ot_estado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_loc text;
  v_cod text := 'OT-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/ordenes/' || new.id;
  v_u   uuid;
begin
  if new.estado is not distinct from old.estado then
    return null;
  end if;
  select nombre into v_loc from public.locales where id = new.local_id;
  -- Al local le importa cuándo empezó, si quedó en pausa y cuándo terminó: que siga después de una pausa, o que se
  -- vuelva a terminar después de una devolución, es asunto de la gestión (ADR 158).
  if new.estado = 'pausada'
     or (new.estado = 'en_curso' and old.iniciada_en is null)
     or (new.estado = 'finalizada' and not exists (
           select 1 from public.ot_historial h where h.ot_id = new.id and h.estado_nuevo = 'finalizada')) then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_estado',
      v_cod || ' en ' || coalesce(v_loc, 'tu local') || ': '
        || case new.estado when 'en_curso' then 'empezó' when 'pausada' then 'en pausa' else 'terminada' end,
      new.titulo, v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado = 'finalizada' then
    perform privado.avisar_con_permiso('ordenes.validar', new.empresa_id, new.local_id, 'ot.finalizada',
      'Para validar: ' || v_cod, new.titulo || ' · ' || coalesce(v_loc, ''), v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado in ('devuelta', 'cancelada') then
    for v_u in select t.usuario_id from public.ot_tecnicos t where t.ot_id = new.id loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(new.empresa_id, v_u, 'ot.' || new.estado::text,
          case new.estado when 'devuelta' then 'Te devolvieron: ' || new.titulo else 'Se canceló: ' || new.titulo end,
          coalesce(v_loc || ' · ', '') || v_cod, v_enl, 'ordenes_trabajo', new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisar_atrasos(p_dia date DEFAULT privado.hoy_ar())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o       record;
  e       record;
  v_n     integer := 0;
  v_cod   text;
begin
  -- OT que vencieron ayer y siguen abiertas: a sus técnicos y a quien asigna en ese local.
  for o in
    select t.id, t.empresa_id, t.local_id, t.numero, t.titulo, l.nombre as local
    from public.ordenes_trabajo t
    join public.locales l on l.id = t.local_id
    where t.vence_en is not null
      and (t.vence_en at time zone 'America/Argentina/Buenos_Aires')::date = p_dia - 1
      and t.estado in ('nueva', 'asignada', 'en_curso', 'pausada', 'devuelta')
  loop
    v_cod := 'OT-' || lpad(o.numero::text, 6, '0');
    perform privado.notificar(o.empresa_id, ot.usuario_id, 'ot.vencida', 'Venció ayer: ' || o.titulo,
      o.local || '. Terminala o avisá qué falta. · ' || v_cod, '/admin/ordenes/' || o.id, 'ordenes_trabajo', o.id)
    from public.ot_tecnicos ot where ot.ot_id = o.id;
    perform privado.avisar_con_permiso('ordenes.asignar', o.empresa_id, o.local_id, 'ot.vencida_gestion',
      'Vencida: ' || v_cod || ' · ' || o.titulo, 'Venció ayer en ' || o.local || ' y sigue abierta.',
      '/admin/ordenes/' || o.id, 'ordenes_trabajo', o.id);
    v_n := v_n + 1;
  end loop;

  -- Ropa y EPP que se reponen hoy: al técnico y al pañol.
  for e in
    select v.*, emp.id as empresa
    from public.empresas emp
    cross join lateral privado.epp_vigente(emp.id, null) v
    where v.reponer_el = p_dia
  loop
    perform privado.notificar(e.empresa, e.tecnico_id, 'epp.reponer', 'Reponé: ' || e.descripcion,
      'Hoy se cumple el plazo de lo que te entregaron. Pedí el cambio en el pañol.', '/admin/herramientas/a-cargo',
      'usuarios', e.tecnico_id);
    perform privado.avisar_con_permiso('entregas.registrar', e.empresa, null, 'epp.reponer_panol',
      'Reponer a ' || coalesce(nullif(e.tecnico_nombre, ''), 'un técnico') || ': ' || e.descripcion,
      'Hoy se cumple el plazo de reposición.', '/admin/herramientas/a-cargo', 'usuarios', e.tecnico_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisos_solicitud(p_solicitud solicitudes, p_comentario text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cod  text := privado.codigo_solicitud(p_solicitud.numero);
  v_enl  text := '/admin/solicitudes/' || p_solicitud.id;
  v_area text;
  v_txt  text;
  v_u    uuid;
  v_tipo text;
  v_perm text;
  v_def  text;
  v_mio  text;
  v_que  text;
begin
  select nombre into v_area from public.areas_solicitud where id = p_solicitud.area_id;
  v_txt := case p_solicitud.estado
    when 'nueva' then 'Nueva solicitud ' || v_cod
    when 'en_panol' then 'Solicitud ' || v_cod || ' en ' || coalesce(v_area, 'el pañol')
    when 'en_compras' then 'Solicitud ' || v_cod || ' en ' || coalesce(v_area, 'compras')
    when 'para_retirar' then 'Solicitud ' || v_cod || ': lista para retirar'
    when 'entregada' then 'Solicitud ' || v_cod || ' entregada'
    when 'rechazada' then 'Rechazaron la solicitud ' || v_cod
    when 'cancelada' then 'Se canceló la solicitud ' || v_cod
  end;
  if p_solicitud.estado = 'nueva' then
    perform privado.avisar_con_permiso('solicitudes.aprobar', p_solicitud.empresa_id, p_solicitud.local_id, 'solicitud.nueva',
      v_txt, coalesce(p_solicitud.motivo, 'Hay que aprobarla.'), v_enl, 'solicitudes', p_solicitud.id);
  elsif p_solicitud.estado in ('en_panol', 'en_compras') then
    if p_solicitud.estado = 'en_panol' then
      v_tipo := 'solicitud.panol'; v_perm := 'entregas.registrar'; v_def := 'Hay que prepararla.';
    else
      v_tipo := 'solicitud.compras'; v_perm := 'solicitudes.gestionar_area'; v_def := 'Falta stock: hay que conseguirlo.';
    end if;
    if exists (select 1 from public.area_solicitud_miembros m join public.membresias x
                 on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
               where m.area_id = p_solicitud.area_id) then
      for v_u in select m.usuario_id from public.area_solicitud_miembros m join public.membresias x
                   on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
                 where m.area_id = p_solicitud.area_id loop
        if v_u is distinct from auth.uid() then
          perform privado.notificar(p_solicitud.empresa_id, v_u, v_tipo, v_txt, coalesce(p_comentario, v_def), v_enl,
            'solicitudes', p_solicitud.id);
        end if;
      end loop;
    else
      perform privado.avisar_con_permiso(v_perm, p_solicitud.empresa_id, null, v_tipo, v_txt, coalesce(p_comentario, v_def),
        v_enl, 'solicitudes', p_solicitud.id);
    end if;
  end if;
  if p_solicitud.estado <> 'nueva' then
    v_mio := case p_solicitud.estado
      when 'en_panol' then 'Están preparando tu pedido'
      when 'en_compras' then 'Tu pedido está en compras'
      when 'para_retirar' then 'Ya podés retirar tu pedido'
      when 'entregada' then 'Te entregaron tu pedido'
      when 'rechazada' then 'Rechazaron tu pedido'
      else 'Se canceló tu pedido'
    end;
    -- Lo que pidió; si alguien escribió algo (por ejemplo, por qué lo rechazan), eso.
    select privado.resumen_items(jsonb_agg(jsonb_build_object('cantidad', i.cantidad, 'unidad', i.unidad, 'descripcion', i.descripcion)
             order by i.orden)) into v_que
      from public.solicitud_items i where i.solicitud_id = p_solicitud.id;
    for v_u in select distinct x from unnest(array[p_solicitud.solicitante_id, p_solicitud.para_usuario_id]) x loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(p_solicitud.empresa_id, v_u, case p_solicitud.estado when 'para_retirar' then 'solicitud.retirar' else 'solicitud.estado' end, v_mio,
          left(coalesce(nullif(trim(coalesce(p_comentario, '')), ''), v_que, 'Mirá el detalle.'), 280) || ' · ' || v_cod, v_enl, 'solicitudes', p_solicitud.id);
      end if;
    end loop;
  end if;
end;
$function$;
