-- =====================================================================================
-- Ubicación en vivo: desde el panel se le pide la ubicación al celular del técnico (ADR 095)
-- · pedidos_ubicacion: quién la pidió, a quién, cuándo y qué respondió el celular.
-- · pedir_ubicacion(): solo en el horario de seguimiento de la empresa; manda un push sin texto (de datos) a los
--   celulares activos del técnico. La app toma la posición y la manda con responder_pedidos_ubicacion().
-- · La respuesta también queda en ubicaciones_tecnico con origen 'consulta' (se ve en el mapa).
-- · Las filas solo se escriben con las funciones; la respuesta se guarda una sola vez.
-- =====================================================================================

create table public.pedidos_ubicacion (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  usuario_id    uuid not null references public.usuarios (id),
  pedido_por    uuid not null references public.usuarios (id),
  pedido_en     timestamptz not null default now(),
  -- enviado: salió el push; sin_celular: la persona no tiene la app con avisos en ningún celular.
  push_estado   text not null check (push_estado in ('enviado', 'sin_celular')),
  respondido_en timestamptz,
  lat           numeric(9, 6) check (lat between -90 and 90),
  lng           numeric(9, 6) check (lng between -180 and 180),
  precision_m   numeric(7, 1) check (precision_m is null or precision_m between 0 and 100000),
  simulada      boolean,
  check ((respondido_en is null) = (lat is null) and (lat is null) = (lng is null))
);
create index pedidos_ubicacion_empresa_idx on public.pedidos_ubicacion (empresa_id, pedido_en desc);
create index pedidos_ubicacion_pendientes_idx on public.pedidos_ubicacion (usuario_id, pedido_en desc) where respondido_en is null;

-- Solo se puede completar la respuesta, una vez; nunca se borra.
create or replace function privado.validar_pedido_ubicacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Los pedidos de ubicación no se borran.' using errcode = '42501';
  end if;
  if old.respondido_en is not null
     or (new.id, new.empresa_id, new.usuario_id, new.pedido_por, new.pedido_en, new.push_estado)
        is distinct from (old.id, old.empresa_id, old.usuario_id, old.pedido_por, old.pedido_en, old.push_estado) then
    raise exception 'El pedido de ubicación no se puede cambiar.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger validar before update or delete on public.pedidos_ubicacion for each row execute function privado.validar_pedido_ubicacion();
create trigger auditar after insert or update or delete on public.pedidos_ubicacion for each row execute function privado.auditar();

alter table public.pedidos_ubicacion enable row level security;
-- Los ve quien sigue a los técnicos, y cada técnico los que le hicieron a él.
create policy pedidos_ubicacion_ver on public.pedidos_ubicacion for select to authenticated
  using (privado.tiene_permiso('tecnicos.consultar_ubicacion', empresa_id)
      or (usuario_id = auth.uid() and privado.es_miembro(empresa_id)));
revoke all on public.pedidos_ubicacion from anon, authenticated;
grant select on public.pedidos_ubicacion to authenticated;

/*
 * Pide la ubicación de una persona de la empresa. Devuelve { id, push_estado, repetido }.
 * Si ya hay un pedido sin responder de hace menos de 2 minutos, devuelve ese (no manda otro push).
 */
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
  if not privado.en_horario_seguimiento(p_empresa, now()) then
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

/*
 * La app responde con la posición del momento. Contesta todos los pedidos sin responder de los últimos 30 minutos
 * del usuario actual en esa empresa y devuelve cuántos. Si no hay ninguno no guarda nada.
 */
create or replace function public.responder_pedidos_ubicacion(
  p_empresa       uuid,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_simulada      boolean default false
)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_n       integer;
begin
  if v_yo is null or not exists (
       select 1 from public.membresias m where m.usuario_id = v_yo and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No sos parte de la empresa.' using errcode = '42501';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'La posición no es válida.' using errcode = '22023';
  end if;
  if p_precision is not null and (p_precision < 0 or p_precision > 100000) then
    raise exception 'La precisión de la ubicación no es válida.' using errcode = '22023';
  end if;

  update public.pedidos_ubicacion
     set respondido_en = greatest(v_momento, pedido_en), lat = round(p_lat, 6), lng = round(p_lng, 6),
         precision_m = round(p_precision, 1), simulada = coalesce(p_simulada, false)
   where empresa_id = p_empresa and usuario_id = v_yo and respondido_en is null
     and pedido_en > now() - interval '30 minutes';
  get diagnostics v_n = row_count;
  if v_n > 0 then
    perform public.registrar_ubicacion(p_empresa, round(p_lat, 6), round(p_lng, 6), p_precision, v_momento,
      'consulta', coalesce(p_simulada, false));
  end if;
  return v_n;
end;
$$;

revoke all on function privado.validar_pedido_ubicacion() from public;
revoke all on function public.pedir_ubicacion(uuid, uuid) from public, anon;
grant execute on function public.pedir_ubicacion(uuid, uuid) to authenticated;
revoke all on function public.responder_pedidos_ubicacion(uuid, numeric, numeric, numeric, timestamptz, boolean) from public, anon;
grant execute on function public.responder_pedidos_ubicacion(uuid, numeric, numeric, numeric, timestamptz, boolean) to authenticated;
