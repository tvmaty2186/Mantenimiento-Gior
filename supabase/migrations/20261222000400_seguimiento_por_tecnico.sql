-- =====================================================================================
-- Seguimiento por técnico (ADR 152).
-- · El horario de la empresa (Configurar seguimiento) queda para quien no tiene turnos cargados.
-- · Quien tiene turnos publicados (de 7 días antes a 7 días después, o uno que esté corriendo) se sigue solo
--   mientras está en un turno de trabajo o de guardia activa; en franco, vacaciones, licencia o guardia pasiva, no.
-- · membresias.seguir_24h: el tilde "Seguir las 24 horas" de la ficha del técnico.
-- · El seguimiento prendido de la empresa sigue siendo la llave general: apagado, no se sigue a nadie.
-- Igual que enHorarioTecnico() de packages/shared.
-- =====================================================================================

alter table public.membresias add column seguir_24h boolean not null default false;

create or replace function privado.en_horario_seguimiento(p_empresa uuid, p_usuario uuid, p_momento timestamptz)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_dia date := (p_momento at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if not exists (select 1 from public.config_seguimiento c where c.empresa_id = p_empresa and c.activo) then
    return false;
  end if;
  if exists (select 1 from public.membresias m
             where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo and m.seguir_24h) then
    return true;
  end if;
  if exists (select 1 from public.turnos_publicados t
             where t.empresa_id = p_empresa and t.usuario_id = p_usuario
               and t.tipo in ('trabajo', 'guardia_activa') and t.inicio <= p_momento and p_momento < t.fin) then
    return true;
  end if;
  if exists (select 1 from public.turnos_publicados t
             where t.empresa_id = p_empresa and t.usuario_id = p_usuario
               and (t.fecha between v_dia - 7 and v_dia + 7 or (t.inicio <= p_momento and p_momento < t.fin))) then
    return false;
  end if;
  return privado.en_horario_seguimiento(p_empresa, p_momento);
end;
$$;
revoke all on function privado.en_horario_seguimiento(uuid, uuid, timestamptz) from public, anon, authenticated;

-- Lo que la app necesita para decidir cuándo mandar la posición: el tilde y los turnos publicados cercanos.
create or replace function public.mi_seguimiento(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_hoy date := privado.hoy_ar();
begin
  if auth.uid() is null or not privado.es_miembro(p_empresa) then
    raise exception 'Sin acceso a la empresa' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'seguir_24h', coalesce((select m.seguir_24h from public.membresias m
                            where m.empresa_id = p_empresa and m.usuario_id = auth.uid()), false),
    'turnos', coalesce((
      select jsonb_agg(jsonb_build_object('fecha', t.fecha, 'inicio', t.inicio, 'fin', t.fin, 'tipo', t.tipo) order by t.inicio)
      from public.turnos_publicados t
      where t.empresa_id = p_empresa and t.usuario_id = auth.uid()
        and (t.fecha between v_hoy - 9 and v_hoy + 9 or (t.inicio <= now() + interval '2 days' and t.fin > now() - interval '2 days'))),
      '[]'::jsonb));
end;
$$;
revoke all on function public.mi_seguimiento(uuid) from public, anon;
grant execute on function public.mi_seguimiento(uuid) to authenticated;

-- Para el panel: cómo se sigue a cada técnico (24 horas, por sus turnos o con el horario de la empresa).
create or replace function public.seguimiento_tecnicos(p_empresa uuid)
returns table (usuario_id uuid, seguir_24h boolean, con_turnos boolean)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_hoy date := privado.hoy_ar();
begin
  if not (privado.tiene_permiso('tecnicos.ver', p_empresa) or privado.tiene_permiso('tecnicos.administrar', p_empresa)
          or privado.tiene_permiso('configuracion.administrar', p_empresa)) then
    raise exception 'No tenés permiso para ver los técnicos.' using errcode = '42501';
  end if;
  return query
    select m.usuario_id, m.seguir_24h,
           exists (select 1 from public.turnos_publicados t
                   where t.empresa_id = p_empresa and t.usuario_id = m.usuario_id
                     and (t.fecha between v_hoy - 7 and v_hoy + 7 or (t.inicio <= now() and now() < t.fin)))
      from public.membresias m
     where m.empresa_id = p_empresa and m.activo;
end;
$$;
revoke all on function public.seguimiento_tecnicos(uuid) from public, anon;
grant execute on function public.seguimiento_tecnicos(uuid) to authenticated;

-- El tilde "Seguir las 24 horas": lo cambia quien configura el seguimiento.
create or replace function public.guardar_seguimiento_24h(p_empresa uuid, p_usuario uuid, p_valor boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('configuracion.administrar', p_empresa) then
    raise exception 'No tenés permiso para cambiar el seguimiento.' using errcode = '42501';
  end if;
  update public.membresias set seguir_24h = coalesce(p_valor, false)
   where empresa_id = p_empresa and usuario_id = p_usuario;
  if not found then
    raise exception 'Esa persona no es de la empresa.' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.guardar_seguimiento_24h(uuid, uuid, boolean) from public, anon;
grant execute on function public.guardar_seguimiento_24h(uuid, uuid, boolean) to authenticated;

-- Las funciones que preguntan si es horario de seguimiento ahora lo preguntan por el técnico.
create or replace function public.registrar_ubicacion(
  p_empresa       uuid,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_origen        text default 'seguimiento',
  p_simulada      boolean default false,
  p_velocidad     numeric default null,
  p_bateria       smallint default null,
  p_dispositivo   text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_avisos  integer := 0;
  v_nombre  text;
  r         record;
  v_ultima  record;
  v_disp    text := nullif(left(btrim(p_dispositivo), 64), '');
begin
  if v_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = v_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No sos parte de la empresa.' using errcode = '42501';
  end if;
  if p_origen not in ('seguimiento', 'consulta', 'accion') then
    raise exception 'Origen de ubicación desconocido.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'La posición no es válida.' using errcode = '22023';
  end if;
  if v_momento < now() - interval '7 days' then
    raise exception 'La posición es muy vieja.' using errcode = '22023';
  end if;
  if p_origen = 'seguimiento' then
    if not privado.en_horario_seguimiento(p_empresa, v_usuario, v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'fuera_de_horario', 'avisos', 0);
    end if;
    if exists (select 1 from public.ubicaciones_tecnico u
               where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
                 and u.dispositivo is not distinct from v_disp
                 and u.registrada_en > v_momento - interval '20 seconds' and u.registrada_en <= v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'muy_seguido', 'avisos', 0);
    end if;
    -- Mismo lugar (ADR 056): a menos de distancia_minima_m de la última guardada y hace menos de 30 minutos.
    select u.lat, u.lng, u.registrada_en into v_ultima
      from public.ubicaciones_tecnico u
     where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
       and u.dispositivo is not distinct from v_disp
       and u.registrada_en <= v_momento
     order by u.registrada_en desc
     limit 1;
    if v_ultima.registrada_en is not null
       and v_ultima.registrada_en > v_momento - interval '30 minutes'
       and privado.distancia_m(p_lat, p_lng, v_ultima.lat, v_ultima.lng) <
           coalesce((select c.distancia_minima_m from public.config_seguimiento c where c.empresa_id = p_empresa), 50) then
      return jsonb_build_object('guardada', false, 'motivo', 'mismo_lugar', 'avisos', 0);
    end if;
  end if;

  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, velocidad_mps, bateria,
    simulada, origen, registrada_en, sin_conexion, dispositivo)
  values (p_empresa, v_usuario, round(p_lat, 6), round(p_lng, 6), p_precision, p_velocidad, p_bateria,
    coalesce(p_simulada, false), p_origen::public.motivo_posicion, v_momento, v_momento < now() - interval '2 minutes', v_disp);

  if coalesce(p_simulada, false) or p_precision is null or p_precision > 100 or v_momento < now() - interval '15 minutes' then
    return jsonb_build_object('guardada', true, 'avisos', 0);
  end if;

  select nombre into v_nombre from public.usuarios where id = v_usuario;
  for r in
    select e.id, e.numero, e.creado_por, e.version, s.nombre as sitio, privado.items_entrega(e.id) as items
    from public.entregas_programadas e
    join public.sitios s on s.id = e.sitio_id and s.activo
    where e.empresa_id = p_empresa and e.tecnico_id = v_usuario and e.estado = 'pendiente'
      and (e.avisado_cerca_en is null or e.avisado_cerca_en < now() - interval '4 hours')
      and privado.distancia_m(p_lat, p_lng, s.lat, s.lng) <= s.radio_m
    for update of e
  loop
    perform privado.notificar(p_empresa, v_usuario, 'entrega.cerca',
      format('Estás en %s: retirá tu entrega', r.sitio),
      format('Entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
      '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    if r.creado_por is not null and r.creado_por <> v_usuario then
      perform privado.notificar(p_empresa, r.creado_por, 'entrega.cerca',
        format('%s está en %s', v_nombre, r.sitio),
        format('No te olvides de darle la entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
        '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    end if;
    update public.entregas_programadas set avisado_cerca_en = now(), version = r.version where id = r.id;
    v_avisos := v_avisos + 1;
  end loop;
  return jsonb_build_object('guardada', true, 'avisos', v_avisos);
end;
$$;

create or replace function public.pedir_ubicacion(p_empresa uuid, p_usuario uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v_previo  public.pedidos_ubicacion;
  v_tokens  text[];
  v_estado  text;
  v_id      uuid;
begin
  if v_yo is null or not privado.tiene_permiso('tecnicos.consultar_ubicacion', p_empresa) then
    raise exception 'No podés pedir ubicaciones.' using errcode = '42501';
  end if;
  if p_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = p_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'Esa persona no está activa en la empresa.' using errcode = '22023';
  end if;
  if not privado.en_horario_seguimiento(p_empresa, p_usuario, now()) then
    raise exception 'Fuera del horario de seguimiento no se pide la ubicación.' using errcode = '22023';
  end if;

  select * into v_previo from public.pedidos_ubicacion
   where empresa_id = p_empresa and usuario_id = p_usuario and respondido_en is null
     and pedido_en > now() - interval '2 minutes'
   order by pedido_en desc limit 1;
  if found then
    return jsonb_build_object('id', v_previo.id, 'push_estado', v_previo.push_estado, 'repetido', true);
  end if;

  select array_agg(d.token order by d.registrado_en desc) into v_tokens
    from public.dispositivos_push d
   where d.empresa_id = p_empresa and d.usuario_id = p_usuario and d.activo and d.plataforma <> 'web';
  v_estado := case when v_tokens is null then 'sin_celular' else 'enviado' end;

  insert into public.pedidos_ubicacion (empresa_id, usuario_id, pedido_por, push_estado)
  values (p_empresa, p_usuario, v_yo, v_estado)
  returning id into v_id;

  -- Push de datos (sin título ni texto): lo recibe la tarea de fondo de la app, que manda la posición.
  if v_tokens is not null and to_regnamespace('net') is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := (select jsonb_agg(jsonb_build_object(
                 'to', t,
                 'priority', 'high',
                 '_contentAvailable', true,
                 'data', jsonb_build_object('tipo', 'ubicacion.pedido', 'pedido_id', v_id, 'empresa_id', p_empresa)))
               from unnest(v_tokens) t),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
      timeout_milliseconds := 10000);
  end if;

  return jsonb_build_object('id', v_id, 'push_estado', v_estado, 'repetido', false);
end;
$$;

create or replace function privado.revisar_presencias(p_ahora timestamptz default now())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r       record;
  v_vis   public.visitas_local;
  v_total integer := 0;
begin
  for r in
    select p.empresa_id, p.usuario_id from privado.presencia_tecnicos p
     where p.candidato_tipo is not null and p.candidato_desde <= p_ahora - interval '3 minutes'
     for update
  loop
    perform privado.confirmar_presencia(r.empresa_id, r.usuario_id);
    v_total := v_total + 1;
  end loop;

  for r in
    select p.empresa_id, p.usuario_id,
           coalesce(greatest(p.ultima_dentro_en, p.dispositivo_visto_en), p.ultima_pos_en) as visto
      from privado.presencia_tecnicos p
     where coalesce(p.dispositivo_visto_en, p.ultima_pos_en) < p_ahora - interval '45 minutes'
     for update
  loop
    select * into v_vis from public.visitas_local v
     where v.empresa_id = r.empresa_id and v.usuario_id = r.usuario_id
     order by v.registrada_en desc, v.recibida_en desc limit 1;
    if v_vis.id is null or v_vis.tipo <> 'llegada' then
      continue;
    end if;
    insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, precision_m, distancia_local_m,
      registrada_en, origen)
    values (r.empresa_id, v_vis.local_id, r.usuario_id, 'salida', v_vis.lat, v_vis.lng, v_vis.precision_m,
      v_vis.distancia_local_m, greatest(r.visto, v_vis.registrada_en + interval '1 second'), 'sin_ubicacion')
    returning * into v_vis;
    update privado.presencia_tecnicos
       set candidato_tipo = null, candidato_local_id = null, candidato_desde = null, candidato_dispositivo = null,
           dispositivo = null, dispositivo_visto_en = null
     where empresa_id = r.empresa_id and usuario_id = r.usuario_id;
    -- Fuera del horario de seguimiento la app deja de mandar a propósito: se cierra sin avisar.
    if privado.en_horario_seguimiento(r.empresa_id, r.usuario_id, p_ahora) then
      perform privado.avisar_visita(v_vis);
    end if;
    v_total := v_total + 1;
  end loop;
  return v_total;
end;
$$;
