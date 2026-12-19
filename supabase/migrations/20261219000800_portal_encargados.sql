-- =====================================================================================
-- Portal de encargados (ADR 125)
-- · public.visita_del_pedido: técnico y día de la OT de un pedido, para quien ve el ticket (el encargado no ve las OT).
-- · suscripciones_avisos_web: el navegador del celular de cada persona (Web Push). Lo registra el portal al tocar
--   "Activar avisos en este celular" y se da de baja al desactivarlo o si el navegador ya no existe.
-- · Cada notificación nueva sale también por Web Push (pg_net → Edge Function `avisos-web`, que cifra y firma con las
--   claves VAPID). La dirección de la función, la clave compartida y las claves VAPID viven en Supabase Vault
--   (`avisos_web_url`, `avisos_web_clave`, `avisos_web_vapid_publica`, `avisos_web_vapid_privada`), nunca en el repo.
--   Las claves VAPID las genera la propia función la primera vez (public.guardar_vapid_web): nadie las ve.
--   Sin Vault, sin pg_net o sin esos secretos no se manda nada (el aviso sigue en la campanita).
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Técnico y día de la visita, visto desde el pedido.
-- -------------------------------------------------------------------------------------
create or replace function public.visita_del_pedido(p_ticket uuid)
returns table (
  ot_numero       bigint,
  estado          public.estado_ot,
  programada_para timestamptz,
  iniciada_en     timestamptz,
  finalizada_en   timestamptz,
  tecnicos        text[]
)
language sql stable security definer
set search_path = ''
as $$
  select o.numero, o.estado, o.programada_para, o.iniciada_en, o.finalizada_en,
         coalesce((
           select array_agg(trim(u.nombre || ' ' || u.apellido) order by ot.principal desc, u.nombre, u.apellido)
             from public.ot_tecnicos ot
             join public.usuarios u on u.id = ot.usuario_id
            where ot.ot_id = o.id), '{}'::text[])
    from public.tickets t
    join public.ordenes_trabajo o on o.id = t.ot_id
   where t.id = p_ticket
     and o.estado <> 'cancelada'
     and privado.tiene_permiso('tickets.ver', t.empresa_id, t.local_id, t.creado_por);
$$;
revoke all on function public.visita_del_pedido(uuid) from public, anon;
grant execute on function public.visita_del_pedido(uuid) to authenticated;

-- -------------------------------------------------------------------------------------
-- Suscripciones de Web Push.
-- -------------------------------------------------------------------------------------
create table public.suscripciones_avisos_web (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  endpoint        text not null check (endpoint ~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?/' and length(endpoint) <= 1000),
  p256dh          text not null check (p256dh ~ '^[A-Za-z0-9_-]{40,200}=*$'),
  auth            text not null check (auth ~ '^[A-Za-z0-9_-]{10,60}=*$'),
  activo          boolean not null default true,
  registrado_en   timestamptz not null default now(),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, endpoint)
);
create index suscripciones_avisos_web_usuario_idx on public.suscripciones_avisos_web (empresa_id, usuario_id) where activo;
create trigger antes_de_guardar before insert or update on public.suscripciones_avisos_web for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.suscripciones_avisos_web for each row execute function privado.auditar();
alter table public.suscripciones_avisos_web enable row level security;
-- Cada uno ve solo las suyas; se escriben únicamente con las funciones de abajo.
create policy suscripciones_avisos_web_propias on public.suscripciones_avisos_web for select to authenticated
  using (usuario_id = (select auth.uid()) and privado.es_miembro(empresa_id));
revoke all on public.suscripciones_avisos_web from anon, authenticated;
grant select on public.suscripciones_avisos_web to authenticated;

create or replace function public.registrar_suscripcion_web(p_empresa uuid, p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.membresias m where m.usuario_id = auth.uid() and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No tenés acceso a esta empresa.' using errcode = '42501';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?/' or length(p_endpoint) > 1000
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{40,200}=*$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{10,60}=*$' then
    raise exception 'Este navegador no puede recibir avisos.' using errcode = '22023';
  end if;
  -- Un navegador es de quien lo usa ahora: si antes entró otra persona, deja de recibir sus avisos.
  update public.suscripciones_avisos_web set activo = false
   where endpoint = p_endpoint and activo and (usuario_id <> auth.uid() or empresa_id <> p_empresa);
  insert into public.suscripciones_avisos_web (empresa_id, usuario_id, endpoint, p256dh, auth)
  values (p_empresa, auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (empresa_id, endpoint) do update
    set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth,
        activo = true, registrado_en = now();
end;
$$;

create or replace function public.quitar_suscripcion_web(p_endpoint text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.suscripciones_avisos_web set activo = false
   where endpoint = p_endpoint and usuario_id = auth.uid() and activo;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Secretos de Vault (si no hay Vault, null).
-- -------------------------------------------------------------------------------------
create or replace function privado.secreto(p_nombre text)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v text;
begin
  if to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v using p_nombre;
  return nullif(v, '');
end;
$$;

-- -------------------------------------------------------------------------------------
-- Envío: al crear la notificación se le pide a la Edge Function que la mande a los navegadores de la persona.
-- -------------------------------------------------------------------------------------
create or replace function privado.avisos_web_al_crear_notificacion()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_url   text;
  v_clave text;
begin
  if to_regnamespace('net') is null or not exists (
    select 1 from public.suscripciones_avisos_web s
     where s.empresa_id = new.empresa_id and s.usuario_id = new.usuario_id and s.activo) then
    return null;
  end if;
  v_url := privado.secreto('avisos_web_url');
  v_clave := privado.secreto('avisos_web_clave');
  if v_url is null or v_clave is null then
    return null;
  end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('notificacion_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gior-clave', v_clave),
    timeout_milliseconds := 10000);
  return null;
exception when others then
  -- El aviso web nunca frena la notificación (queda en la campanita).
  return null;
end;
$$;
create trigger enviar_avisos_web after insert on public.notificaciones
  for each row execute function privado.avisos_web_al_crear_notificacion();

-- Lo que la Edge Function necesita para mandar una notificación (solo con la clave compartida y la service_role).
create or replace function public.aviso_web_para_enviar(p_clave text, p_notificacion uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  n public.notificaciones;
  v_clave text := privado.secreto('avisos_web_clave');
begin
  if v_clave is null or p_clave is null or p_clave <> v_clave then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select * into n from public.notificaciones where id = p_notificacion;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'titulo', n.titulo,
    'cuerpo', coalesce(n.cuerpo, ''),
    'url', '/admin/avisos/ir/' || n.id,
    'etiqueta', coalesce(n.entidad || ':' || n.entidad_id::text, n.id::text),
    'urgente', n.tipo like '%urgencia%' or n.tipo = 'ot.urgente',
    'vapid_publica', privado.secreto('avisos_web_vapid_publica'),
    'vapid_privada', privado.secreto('avisos_web_vapid_privada'),
    'suscripciones', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
        from public.suscripciones_avisos_web s
       where s.empresa_id = n.empresa_id and s.usuario_id = n.usuario_id and s.activo), '[]'::jsonb));
end;
$$;

-- La primera vez, la Edge Function genera las claves VAPID y las guarda (si ya hay, no las cambia).
create or replace function public.guardar_vapid_web(p_clave text, p_publica text, p_privada text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_clave text := privado.secreto('avisos_web_clave');
begin
  if v_clave is null or p_clave is null or p_clave <> v_clave then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if privado.secreto('avisos_web_vapid_publica') is null and privado.secreto('avisos_web_vapid_privada') is null then
    if p_publica !~ '^[A-Za-z0-9_-]{80,100}$' or p_privada !~ '^[A-Za-z0-9_-]{40,50}$' then
      raise exception 'Claves VAPID inválidas.' using errcode = '22023';
    end if;
    execute 'select vault.create_secret($1, $2)' using p_publica, 'avisos_web_vapid_publica';
    execute 'select vault.create_secret($1, $2)' using p_privada, 'avisos_web_vapid_privada';
  end if;
  return privado.secreto('avisos_web_vapid_publica');
end;
$$;

-- Clave pública VAPID para que el navegador se suscriba (null si los avisos web no están preparados).
create or replace function public.clave_publica_avisos_web()
returns text
language sql stable security definer
set search_path = ''
as $$
  select case when auth.uid() is not null and privado.secreto('avisos_web_clave') is not null
              then privado.secreto('avisos_web_vapid_publica') end;
$$;

-- Navegadores que ya no existen (el servicio de push respondió 404 o 410).
create or replace function public.bajar_suscripciones_web(p_clave text, p_ids uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_clave text := privado.secreto('avisos_web_clave');
begin
  if v_clave is null or p_clave is null or p_clave <> v_clave then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  update public.suscripciones_avisos_web set activo = false where id = any (p_ids) and activo;
end;
$$;

revoke all on function public.registrar_suscripcion_web(uuid, text, text, text) from public, anon;
grant execute on function public.registrar_suscripcion_web(uuid, text, text, text) to authenticated;
revoke all on function public.quitar_suscripcion_web(text) from public, anon;
grant execute on function public.quitar_suscripcion_web(text) to authenticated;
revoke all on function privado.secreto(text) from public, anon, authenticated;
revoke all on function privado.avisos_web_al_crear_notificacion() from public, anon, authenticated;
revoke all on function public.aviso_web_para_enviar(text, uuid) from public, anon, authenticated;
grant execute on function public.aviso_web_para_enviar(text, uuid) to service_role;
revoke all on function public.bajar_suscripciones_web(text, uuid[]) from public, anon, authenticated;
grant execute on function public.bajar_suscripciones_web(text, uuid[]) to service_role;
revoke all on function public.guardar_vapid_web(text, text, text) from public, anon, authenticated;
grant execute on function public.guardar_vapid_web(text, text, text) to service_role;
revoke all on function public.clave_publica_avisos_web() from public, anon;
grant execute on function public.clave_publica_avisos_web() to authenticated;
