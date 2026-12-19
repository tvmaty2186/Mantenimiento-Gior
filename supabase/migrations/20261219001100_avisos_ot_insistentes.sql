-- =====================================================================================
-- ADR 130: el aviso de OT asignada no se puede pasar por alto.
-- · "Me asignan una OT" y "Me asignan una urgencia" no se pueden apagar (antes se podían desactivar en Mis avisos).
-- · Salen con prioridad alta (antes solo las que decían "urgencia": las urgencias reales, 'ot.asignada_urgente',
--   salían con prioridad normal y Android las podía demorar con la pantalla apagada) y por el canal de alarma
--   'ot-asignada' de la app.
-- · Insisten: si el técnico no confirma la lectura, el aviso vuelve a sonar cada 2 minutos durante 30 minutos,
--   mientras la OT siga sin empezar.
-- · A los 5 minutos sin confirmar (o al momento, si el técnico no tiene celular registrado o el envío falló) se avisa
--   a quien asigna técnicos en ese local ('ot.sin_confirmar'), también con alarma.
-- =====================================================================================

alter table public.notificaciones
  add column insistencias smallint not null default 0,
  add column ultima_insistencia timestamptz,
  add column escalada_en timestamptz;

comment on column public.notificaciones.insistencias is 'Veces que se volvió a mandar el aviso sin confirmar (ADR 130).';
comment on column public.notificaciones.escalada_en is 'Cuándo se avisó a quien asigna que el técnico no confirmó (ADR 130).';

create index notificaciones_sin_confirmar_idx on public.notificaciones (creado_en)
  where leida_en is null and tipo in ('ot.asignada', 'ot.asignada_urgente');

-- Avisos que no se pueden apagar y suenan como alarma.
create or replace function privado.aviso_critico(p_tipo text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p_tipo in ('ot.asignada', 'ot.asignada_urgente', 'ot.sin_confirmar');
$$;

create or replace function privado.notificar(
  p_empresa uuid, p_usuario uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text,
  p_entidad text default null, p_entidad_id uuid default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_usuario is null then
    return;
  end if;
  -- Los avisos críticos llegan aunque la persona los haya apagado antes (ADR 130).
  if not privado.aviso_critico(p_tipo) and privado.elige_aviso(p_empresa, p_usuario, p_tipo) is false then
    return;
  end if;
  insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo, cuerpo, enlace, entidad, entidad_id)
  values (p_empresa, p_usuario, p_tipo, left(p_titulo, 80), left(p_cuerpo, 300), p_enlace, p_entidad, p_entidad_id);
  perform privado.emitir_evento('notificacion.creada', 'notificaciones', null, p_empresa,
    jsonb_build_object('usuario_id', p_usuario, 'tipo', p_tipo, 'titulo', left(p_titulo, 80)));
end;
$$;

-- Un mensaje de Expo por celular. Los críticos: prioridad alta, canal de alarma y sin vencer en una hora.
create or replace function privado.mensajes_push(n public.notificaciones, p_tokens text[], p_titulo text)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
           'to', t,
           'title', p_titulo,
           'body', coalesce(n.cuerpo, ''),
           'sound', 'default',
           'channelId', case when privado.aviso_critico(n.tipo) then 'ot-asignada' else 'avisos' end,
           'priority', case when privado.aviso_critico(n.tipo) or n.tipo like '%urgen%' then 'high' else 'default' end,
           'interruptionLevel', case when privado.aviso_critico(n.tipo) then 'time-sensitive' else 'active' end,
           'ttl', case when privado.aviso_critico(n.tipo) then 3600 else 86400 end,
           'data', jsonb_build_object('notificacion_id', n.id, 'tipo', n.tipo, 'enlace', n.enlace,
                                      'entidad', n.entidad, 'entidad_id', n.entidad_id,
                                      'critico', privado.aviso_critico(n.tipo))))
    from unnest(p_tokens) t;
$$;

create or replace function privado.tokens_push(p_empresa uuid, p_usuario uuid)
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select array_agg(d.token order by d.registrado_en desc)
    from public.dispositivos_push d
   where d.empresa_id = p_empresa and d.usuario_id = p_usuario and d.activo;
$$;

create or replace function privado.enviar_push(p_notificacion uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n        public.notificaciones;
  v_tokens text[];
  v_sol    bigint;
begin
  select * into n from public.notificaciones where id = p_notificacion and push_estado = 'pendiente' for update skip locked;
  if not found or to_regnamespace('net') is null then
    return;
  end if;
  v_tokens := privado.tokens_push(n.empresa_id, n.usuario_id);
  if v_tokens is null then
    update public.notificaciones set push_estado = 'sin_dispositivo' where id = n.id;
    return;
  end if;
  v_sol := net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := privado.mensajes_push(n, v_tokens, n.titulo),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
    timeout_milliseconds := 10000);
  update public.notificaciones set push_estado = 'enviada', push_solicitud = v_sol, push_tokens = v_tokens where id = n.id;
end;
$$;

-- Insistir y avisar a quien asigna (ADR 130). Lo llama procesar_push cada minuto.
create or replace function privado.insistir_avisos_ot()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r        record;
  v_tokens text[];
  v_n      integer := 0;
  v_quien  text;
  v_cod    text;
begin
  for r in
    select n.*, o.local_id, o.numero, o.titulo as ot_titulo
      from public.notificaciones n
      join public.ordenes_trabajo o on o.id = n.entidad_id and o.empresa_id = n.empresa_id
     where n.tipo in ('ot.asignada', 'ot.asignada_urgente')
       and n.leida_en is null
       and n.creado_en >= now() - interval '30 minutes'
       and o.estado in ('nueva', 'asignada')
       and exists (select 1 from public.ot_tecnicos t where t.ot_id = o.id and t.usuario_id = n.usuario_id)
     order by n.creado_en
     limit 500
     for update of n skip locked
  loop
    -- Volver a sonar cada 2 minutos (con un margen para el reloj de pg_cron), hasta 15 veces.
    if to_regnamespace('net') is not null
       and r.insistencias < 15
       and coalesce(r.ultima_insistencia, r.creado_en) <= now() - interval '110 seconds' then
      v_tokens := privado.tokens_push(r.empresa_id, r.usuario_id);
      if v_tokens is not null then
        perform net.http_post(
          url := 'https://exp.host/--/api/v2/push/send',
          body := privado.mensajes_push(
            (select x from public.notificaciones x where x.id = r.id),
            v_tokens, left('Sin confirmar: ' || r.titulo, 80)),
          headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
          timeout_milliseconds := 10000);
        update public.notificaciones
           set insistencias = insistencias + 1, ultima_insistencia = now()
         where id = r.id;
        v_n := v_n + 1;
      end if;
    end if;

    -- Avisar a quien asigna: a los 5 minutos, o enseguida si el aviso no puede llegar al celular.
    if r.escalada_en is null
       and (r.creado_en <= now() - interval '5 minutes' or r.push_estado in ('sin_dispositivo', 'error')) then
      select nullif(trim(u.nombre || ' ' || u.apellido), '') into v_quien from public.usuarios u where u.id = r.usuario_id;
      v_cod := 'OT-' || lpad(r.numero::text, 6, '0');
      perform privado.avisar_con_permiso('ordenes.asignar', r.empresa_id, r.local_id, 'ot.sin_confirmar',
        coalesce(v_quien, 'El técnico') || ' no confirmó la ' || v_cod,
        case when r.push_estado in ('sin_dispositivo', 'error')
             then 'No tiene la app con avisos en el celular. Llamalo. '
             else 'No respondió al aviso en 5 minutos. Llamalo. ' end || r.ot_titulo,
        '/admin/ordenes/' || r.entidad_id, 'ordenes_trabajo', r.entidad_id);
      update public.notificaciones set escalada_en = now() where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;

create or replace function privado.procesar_push()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r      record;
  e      record;
  v_ok   boolean;
  v_n    integer := 0;
begin
  if to_regnamespace('net') is null then
    return privado.insistir_avisos_ot();
  end if;
  for r in
    select n.id, n.push_tokens, resp.status_code, resp.content
      from public.notificaciones n
      join net._http_response resp on resp.id = n.push_solicitud
     where n.push_estado = 'enviada'
  loop
    v_ok := false;
    if r.status_code = 200 and r.content is not null and jsonb_typeof(r.content::jsonb -> 'data') = 'array' then
      for e in select x.valor, x.i from jsonb_array_elements(r.content::jsonb -> 'data') with ordinality as x(valor, i) loop
        if e.valor ->> 'status' = 'ok' then
          v_ok := true;
        elsif e.valor -> 'details' ->> 'error' = 'DeviceNotRegistered' then
          update public.dispositivos_push set activo = false where token = r.push_tokens[e.i] and activo;
        end if;
      end loop;
    end if;
    update public.notificaciones set push_estado = case when v_ok then 'entregada' else 'error' end where id = r.id;
    v_n := v_n + 1;
  end loop;

  update public.notificaciones set push_estado = 'error'
   where push_estado = 'enviada' and creado_en < now() - interval '1 hour';

  for r in
    select id from public.notificaciones
     where push_estado = 'pendiente' and creado_en >= now() - interval '1 hour'
     order by creado_en limit 500
  loop
    perform privado.enviar_push(r.id);
    v_n := v_n + 1;
  end loop;
  update public.notificaciones set push_estado = 'error'
   where push_estado = 'pendiente' and creado_en < now() - interval '1 hour';

  return v_n + privado.insistir_avisos_ot();
end;
$$;

-- Las preferencias guardadas para apagar un aviso crítico ya no valen: se borran para que la pantalla no mienta.
delete from public.preferencias_avisos where tipo in ('ot.asignada', 'ot.asignada_urgente') and activo = false;

revoke all on function privado.aviso_critico(text) from public, anon, authenticated;
revoke all on function privado.mensajes_push(public.notificaciones, text[], text) from public, anon, authenticated;
revoke all on function privado.tokens_push(uuid, uuid) from public, anon, authenticated;
revoke all on function privado.insistir_avisos_ot() from public, anon, authenticated;
revoke all on function privado.enviar_push(uuid) from public, anon, authenticated;
revoke all on function privado.procesar_push() from public, anon, authenticated;
revoke all on function privado.notificar(uuid, uuid, text, text, text, text, text, uuid) from public, anon, authenticated;
