-- =====================================================================================
-- Trabajo sin señal en la app de técnicos (ADR 062)
-- · La app guarda en el celular lo que el técnico hace sin señal (iniciar, pausar, seguir, finalizar) y lo manda
--   cuando vuelve la señal, en orden, con la hora y la posición del momento en que lo hizo.
-- · sincronizar_estado_ot() es idempotente (public.operaciones): si el envío se repite no se aplica dos veces.
--   No exige la versión de la OT (el técnico no pudo ver los cambios de otros); las reglas de transición, permiso,
--   asignación y motivo siguen igual. Si la acción ya no se puede hacer, queda "rechazada" con el motivo y la cola
--   sigue con la próxima.
-- · El historial anota la hora del celular y que se hizo sin conexión.
-- =====================================================================================

alter table public.ot_historial
  add column hora_dispositivo timestamptz,
  add column sin_conexion     boolean not null default false;

-- Igual que en ADR 060, más la hora del celular (si vino).
create or replace function privado.sello_ubicacion_historial()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_sello jsonb := nullif(current_setting('app.sello_ubicacion', true), '')::jsonb;
  v_local public.locales;
begin
  if v_sello is null or (v_sello ->> 'ot')::uuid is distinct from new.ot_id then
    return new;
  end if;
  new.lat := (v_sello ->> 'lat')::numeric;
  new.lng := (v_sello ->> 'lng')::numeric;
  new.precision_m := (v_sello ->> 'precision')::numeric;
  if v_sello ? 'hora' then
    new.hora_dispositivo := (v_sello ->> 'hora')::timestamptz;
    new.sin_conexion := true;
  end if;
  select l.* into v_local
    from public.locales l join public.ordenes_trabajo o on o.local_id = l.id
   where o.id = new.ot_id;
  if v_local.lat is not null then
    new.distancia_local_m := round(privado.distancia_m(new.lat, new.lng, v_local.lat, v_local.lng));
  end if;
  return new;
end;
$$;

-- Cambio de estado con sello de ubicación; con p_hora es una acción hecha sin señal.
create or replace function privado.cambiar_estado_con_sello(
  p_ot uuid, p_estado public.estado_ot, p_motivo text, p_version integer,
  p_lat numeric, p_lng numeric, p_precision numeric, p_simulada boolean, p_hora timestamptz)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot      public.ordenes_trabajo;
  v_version integer;
  v_sello   jsonb;
begin
  if p_estado not in ('en_curso', 'pausada', 'finalizada') then
    raise exception 'Desde la app solo se inicia, pausa o finaliza.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Hace falta tu ubicación para este paso. Prendé el GPS y probá de nuevo.' using errcode = '22023';
  end if;
  if p_precision is not null and (p_precision < 0 or p_precision > 100000) then
    raise exception 'La precisión de la ubicación no es válida.' using errcode = '22023';
  end if;
  if p_hora is not null and (p_hora < now() - interval '7 days' or p_hora > now() + interval '10 minutes') then
    raise exception 'La hora del celular no es válida. Revisá la fecha y la hora del teléfono.' using errcode = '22023';
  end if;
  select * into v_ot from public.ordenes_trabajo o where o.id = p_ot;

  v_sello := jsonb_build_object('ot', p_ot, 'lat', round(p_lat, 6), 'lng', round(p_lng, 6), 'precision', round(p_precision, 1));
  if p_hora is not null then
    v_sello := v_sello || jsonb_build_object('hora', least(p_hora, now()));
  end if;
  perform set_config('app.sello_ubicacion', v_sello::text, true);
  -- cambiar_estado_ot() controla permiso, asignación, transición, motivo y versión.
  v_version := public.cambiar_estado_ot(p_ot, p_estado, p_motivo, p_version);
  perform set_config('app.sello_ubicacion', '', true);

  -- Sin señal: las horas de la OT son las del celular (no las de llegada), sin pasar de ahora ni antes de crearla.
  if p_hora is not null then
    perform set_config('app.cambio_estado_ot', 'si', true);
    update public.ordenes_trabajo
       set iniciada_en   = case when p_estado = 'en_curso' and v_ot.iniciada_en is null
                                then greatest(least(p_hora, now()), v_ot.creado_en) else iniciada_en end,
           finalizada_en = case when p_estado = 'finalizada'
                                then greatest(least(p_hora, now()), coalesce(iniciada_en, v_ot.creado_en)) else finalizada_en end
     where id = p_ot
    returning version into v_version;
    perform set_config('app.cambio_estado_ot', '', true);
  end if;

  perform public.registrar_ubicacion(v_ot.empresa_id, round(p_lat, 6), round(p_lng, 6), p_precision,
    coalesce(least(p_hora, now()), now()), 'accion', coalesce(p_simulada, false));
  return v_version;
end;
$$;

-- Con señal (ADR 060): mismo contrato de antes.
create or replace function public.cambiar_estado_ot_app(
  p_ot        uuid,
  p_estado    public.estado_ot,
  p_motivo    text,
  p_version   integer,
  p_lat       numeric,
  p_lng       numeric,
  p_precision numeric default null,
  p_simulada  boolean default false
)
returns integer
language sql security definer
set search_path = ''
as $$
  select privado.cambiar_estado_con_sello(p_ot, p_estado, p_motivo, p_version, p_lat, p_lng, p_precision, p_simulada, null);
$$;

-- Sin señal: lo manda la cola del celular. Devuelve {"estado": "aplicada"|"rechazada", "version", "mensaje"}.
create or replace function public.sincronizar_estado_ot(
  p_operacion uuid,
  p_ot        uuid,
  p_estado    public.estado_ot,
  p_motivo    text,
  p_lat       numeric,
  p_lng       numeric,
  p_precision numeric,
  p_simulada  boolean,
  p_hora      timestamptz
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_previa    public.operaciones;
  v_version   integer;
  v_resultado jsonb;
  v_estado    public.estado_operacion;
begin
  if auth.uid() is null then
    raise exception 'Tenés que ingresar de nuevo.' using errcode = '42501';
  end if;
  if p_operacion is null or p_hora is null then
    raise exception 'Faltan datos de la acción guardada.' using errcode = '22023';
  end if;
  select * into v_previa from public.operaciones where operacion_id = p_operacion;
  if found then
    if v_previa.usuario_id is distinct from auth.uid() then
      raise exception 'Esa acción no es tuya.' using errcode = '42501';
    end if;
    return v_previa.resultado;  -- Ya se había recibido: no se aplica otra vez.
  end if;

  begin
    select o.version into v_version from public.ordenes_trabajo o where o.id = p_ot;
    if v_version is null then
      raise exception 'No tenés permiso para cambiar esta OT.' using errcode = '42501';
    end if;
    v_version := privado.cambiar_estado_con_sello(p_ot, p_estado, p_motivo, v_version, p_lat, p_lng, p_precision, p_simulada, p_hora);
    v_estado := 'aplicada';
    v_resultado := jsonb_build_object('estado', 'aplicada', 'version', v_version);
  exception when others then
    -- La acción ya no se puede hacer (por ejemplo, la OT se canceló mientras no había señal).
    v_estado := 'rechazada';
    v_resultado := jsonb_build_object('estado', 'rechazada', 'mensaje', sqlerrm);
  end;

  insert into public.operaciones (operacion_id, usuario_id, tipo, estado, resultado, hora_dispositivo)
  values (p_operacion, auth.uid(), 'ot.estado', v_estado, v_resultado, p_hora);
  return v_resultado;
end;
$$;

revoke all on function privado.cambiar_estado_con_sello(uuid, public.estado_ot, text, integer, numeric, numeric, numeric, boolean, timestamptz)
  from public, anon, authenticated;
revoke all on function public.sincronizar_estado_ot(uuid, uuid, public.estado_ot, text, numeric, numeric, numeric, boolean, timestamptz)
  from public, anon;
grant execute on function public.sincronizar_estado_ot(uuid, uuid, public.estado_ot, text, numeric, numeric, numeric, boolean, timestamptz)
  to authenticated;
