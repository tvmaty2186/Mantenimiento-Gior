-- Avisos a quien asigna sin el código en el título (ADR 185, sigue al ADR 182).
-- "Urgente para asignar", "Sin técnico disponible" y "Sin atender" decían "…: OT-000123": ahora dicen qué es el trabajo
-- ("Urgente para asignar: Pierde gas la hornalla") y abajo dónde, lo que hay que hacer y el código al final ("· OT-000123"),
-- que la lista de avisos muestra chico. Las notificaciones guardadas no se tocan (son inmutables).

CREATE OR REPLACE FUNCTION privado.despachar_ot(p_ot uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ot    public.ordenes_trabajo;
  v_modo  public.modo_despacho;
  v_c     record;
  v_cod   text;
  v_loc   text;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or v_ot.estado <> 'nueva' or exists (select 1 from public.ot_tecnicos t where t.ot_id = p_ot) then
    return null;
  end if;
  v_cod := 'OT-' || lpad(v_ot.numero::text, 6, '0');
  select coalesce(nullif(trim(nombre), ''), 'Sin local') into v_loc from public.locales where id = v_ot.local_id;
  v_loc := coalesce(v_loc, 'Sin local');
  select modo into v_modo from public.config_despacho where empresa_id = v_ot.empresa_id;

  if coalesce(v_modo, 'manual') = 'manual' then
    if v_ot.atencion = 'inmediata' then
      perform privado.avisar_gestores(p_ot, 'ot.inmediata', 'Urgente para asignar: ' || v_ot.titulo,
        v_loc || '. Todavía no tiene técnico. · ' || v_cod);
    end if;
    return null;
  end if;

  select * into v_c from privado.candidatos_despacho(v_ot.empresa_id, v_ot.local_id, v_ot.area_gestion_id, v_ot.atencion,
    case when v_ot.atencion = 'inmediata' then now() else coalesce(v_ot.programada_para, now()) end) c
  where c.apto limit 1;

  if v_c.usuario_id is null then
    perform privado.avisar_gestores(p_ot, 'ot.sin_tecnico', 'Sin técnico disponible: ' || v_ot.titulo,
      v_loc || '. Asignala a mano. · ' || v_cod);
    return null;
  end if;

  insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (v_ot.empresa_id, p_ot, v_c.usuario_id, true);
  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo
     set estado = 'asignada',
         asignacion_automatica = jsonb_build_object('usuario_id', v_c.usuario_id, 'especialidad', v_c.especialidad,
           'cobertura', v_c.cobertura, 'turno', v_c.turno, 'distancia_m', round(v_c.distancia_m::numeric),
           'carga', v_c.carga, 'en', now())
   where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo) values (v_ot.empresa_id, p_ot, 'nueva', 'asignada');
  perform privado.emitir_evento('ot.tecnicos_asignados', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('tecnicos', jsonb_build_array(v_c.usuario_id), 'automatico', true));
  return v_c.usuario_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.revisar_inmediatas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ot record;
  n    integer := 0;
begin
  for v_ot in
    select o.id, o.numero, o.titulo, o.estado, coalesce(nullif(trim(l.nombre), ''), 'Sin local') as local
      from public.ordenes_trabajo o
      left join public.locales l on l.id = o.local_id
      left join public.config_despacho c on c.empresa_id = o.empresa_id
    where o.atencion = 'inmediata' and o.estado in ('nueva', 'asignada')
      and o.creado_en < now() - make_interval(mins => coalesce(c.minutos_respuesta, 30))
      and not exists (select 1 from public.notificaciones n2 where n2.entidad_id = o.id and n2.tipo = 'ot.sin_atender')
  loop
    perform privado.avisar_gestores(v_ot.id, 'ot.sin_atender', 'Sin atender: ' || v_ot.titulo,
      v_ot.local || case when v_ot.estado = 'nueva' then '. Sigue sin técnico.' else '. El técnico no la empezó.' end
        || ' · OT-' || lpad(v_ot.numero::text, 6, '0'));
    n := n + 1;
  end loop;
  return n;
end;
$function$
;
