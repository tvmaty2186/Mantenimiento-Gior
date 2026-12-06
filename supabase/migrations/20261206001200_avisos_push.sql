-- =====================================================================================
-- Avisos push a la app de técnicos (ADR 061)
-- · dispositivos_push: el celular de cada persona (token de Expo). Lo registra la app al entrar y lo da de baja al salir.
-- · Cada notificación nueva sale por push a los celulares activos de esa persona (pg_net → servicio de Expo).
--   El envío es asíncrono y no frena la transacción; si falla o no hay pg_net, queda "pendiente" y lo reintenta
--   la tarea programada.
-- · La respuesta de Expo se revisa cada minuto: un celular que ya no existe (DeviceNotRegistered) se desactiva.
-- =====================================================================================

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end;
$$;

create table public.dispositivos_push (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  token           text not null check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
  plataforma      text not null check (plataforma in ('android', 'ios', 'web')),
  activo          boolean not null default true,
  registrado_en   timestamptz not null default now(),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, token)
);
create index dispositivos_push_usuario_idx on public.dispositivos_push (empresa_id, usuario_id) where activo;
create trigger antes_de_guardar before insert or update on public.dispositivos_push for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.dispositivos_push for each row execute function privado.auditar();
alter table public.dispositivos_push enable row level security;
-- Cada uno ve solo sus celulares; se escriben únicamente con las funciones de abajo.
create policy dispositivos_push_propios on public.dispositivos_push for select to authenticated
  using (usuario_id = auth.uid() and privado.es_miembro(empresa_id));
revoke all on public.dispositivos_push from anon, authenticated;
grant select on public.dispositivos_push to authenticated;

-- Estado del push de cada notificación (las anteriores a este cambio quedan en null: no se mandan).
alter table public.notificaciones
  add column push_estado    text check (push_estado in ('pendiente', 'enviada', 'entregada', 'sin_dispositivo', 'error')),
  add column push_solicitud bigint,
  add column push_tokens    text[];
alter table public.notificaciones alter column push_estado set default 'pendiente';
create index notificaciones_push_idx on public.notificaciones (push_estado, creado_en) where push_estado in ('pendiente', 'enviada');

-- -------------------------------------------------------------------------------------
-- Registrar y dar de baja el celular (la app, con la sesión del usuario).
-- -------------------------------------------------------------------------------------
create or replace function public.registrar_dispositivo_push(p_empresa uuid, p_token text, p_plataforma text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.membresias m where m.usuario_id = auth.uid() and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No tenés acceso a esta empresa.' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$' then
    raise exception 'El aviso del celular no es válido.' using errcode = '22023';
  end if;
  if p_plataforma is null or p_plataforma not in ('android', 'ios', 'web') then
    raise exception 'El tipo de celular no es válido.' using errcode = '22023';
  end if;
  -- Un celular es de quien lo usa ahora: si antes entró otra persona, deja de recibir sus avisos.
  update public.dispositivos_push set activo = false
   where token = p_token and activo and (usuario_id <> auth.uid() or empresa_id <> p_empresa);
  insert into public.dispositivos_push (empresa_id, usuario_id, token, plataforma)
  values (p_empresa, auth.uid(), p_token, p_plataforma)
  on conflict (empresa_id, token) do update
    set usuario_id = excluded.usuario_id, plataforma = excluded.plataforma, activo = true, registrado_en = now();
end;
$$;

create or replace function public.quitar_dispositivo_push(p_token text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.dispositivos_push set activo = false
   where token = p_token and usuario_id = auth.uid() and activo;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Envío por pg_net al servicio de push de Expo.
-- -------------------------------------------------------------------------------------
create or replace function privado.enviar_push(p_notificacion uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  n          public.notificaciones;
  v_tokens   text[];
  v_mensajes jsonb;
  v_sol      bigint;
begin
  select * into n from public.notificaciones where id = p_notificacion and push_estado = 'pendiente' for update skip locked;
  if not found or to_regnamespace('net') is null then
    return;
  end if;
  select array_agg(d.token order by d.registrado_en desc) into v_tokens
    from public.dispositivos_push d
   where d.empresa_id = n.empresa_id and d.usuario_id = n.usuario_id and d.activo;
  if v_tokens is null then
    update public.notificaciones set push_estado = 'sin_dispositivo' where id = n.id;
    return;
  end if;
  select jsonb_agg(jsonb_build_object(
           'to', t,
           'title', n.titulo,
           'body', coalesce(n.cuerpo, ''),
           'sound', 'default',
           'channelId', 'avisos',
           'priority', case when n.tipo like '%urgencia%' or n.tipo = 'ot.urgente' then 'high' else 'default' end,
           'data', jsonb_build_object('notificacion_id', n.id, 'tipo', n.tipo, 'enlace', n.enlace,
                                      'entidad', n.entidad, 'entidad_id', n.entidad_id)))
    into v_mensajes
    from unnest(v_tokens) t;
  v_sol := net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := v_mensajes,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
    timeout_milliseconds := 10000);
  update public.notificaciones set push_estado = 'enviada', push_solicitud = v_sol, push_tokens = v_tokens where id = n.id;
end;
$$;

create or replace function privado.push_al_crear_notificacion()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.push_estado = 'pendiente' then
    perform privado.enviar_push(new.id);
  end if;
  return null;
end;
$$;
create trigger enviar_push after insert on public.notificaciones for each row execute function privado.push_al_crear_notificacion();

-- Cada minuto: lee las respuestas de Expo, desactiva celulares que ya no existen y reintenta lo pendiente.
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
    return 0;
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

  -- Sin respuesta después de una hora: se da por perdido.
  update public.notificaciones set push_estado = 'error'
   where push_estado = 'enviada' and creado_en < now() - interval '1 hour';

  -- Pendientes (por ejemplo, si el envío no pudo salir): se reintentan durante una hora; después ya no sirven.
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
  return v_n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-push', '* * * * *', 'select privado.procesar_push()');
  end if;
end;
$$;

revoke all on function public.registrar_dispositivo_push(uuid, text, text) from public, anon;
grant execute on function public.registrar_dispositivo_push(uuid, text, text) to authenticated;
revoke all on function public.quitar_dispositivo_push(text) from public, anon;
grant execute on function public.quitar_dispositivo_push(text) to authenticated;
revoke all on function privado.enviar_push(uuid) from public, anon, authenticated;
revoke all on function privado.push_al_crear_notificacion() from public, anon, authenticated;
revoke all on function privado.procesar_push() from public, anon, authenticated;
