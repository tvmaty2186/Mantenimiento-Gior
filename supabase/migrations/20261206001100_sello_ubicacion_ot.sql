-- =====================================================================================
-- Sello de ubicación en las acciones de la OT desde la app (ADR 060)
-- Iniciar, pausar, seguir y finalizar desde el celular exigen la posición del momento. Queda en el
-- historial de la OT (con la distancia al local) y como posición "accion" del técnico.
-- El historial sigue siendo solo INSERT: la posición se pasa al trigger por una variable de la transacción.
-- =====================================================================================

alter table public.ot_historial
  add column lat               numeric(9, 6) check (lat is null or lat between -90 and 90),
  add column lng               numeric(9, 6) check (lng is null or lng between -180 and 180),
  add column precision_m       numeric(7, 1) check (precision_m is null or precision_m between 0 and 100000),
  add column distancia_local_m integer check (distancia_local_m is null or distancia_local_m >= 0),
  add constraint ot_historial_lat_lng_juntos check ((lat is null) = (lng is null));

-- Completa la posición del historial con la que dejó cambiar_estado_ot_app() en la transacción.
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
  select l.* into v_local
    from public.locales l join public.ordenes_trabajo o on o.local_id = l.id
   where o.id = new.ot_id;
  if v_local.lat is not null then
    new.distancia_local_m := round(privado.distancia_m(new.lat, new.lng, v_local.lat, v_local.lng));
  end if;
  return new;
end;
$$;

create trigger sello_ubicacion before insert on public.ot_historial
  for each row execute function privado.sello_ubicacion_historial();

-- Cambiar el estado desde la app: mismo control que cambiar_estado_ot() más la posición obligatoria.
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
language plpgsql security definer
set search_path = ''
as $$
declare
  v_empresa uuid;
  v_version integer;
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
  select o.empresa_id into v_empresa from public.ordenes_trabajo o where o.id = p_ot;

  perform set_config('app.sello_ubicacion',
    jsonb_build_object('ot', p_ot, 'lat', round(p_lat, 6), 'lng', round(p_lng, 6), 'precision', round(p_precision, 1))::text, true);
  -- cambiar_estado_ot() controla permiso, asignación, transición, motivo y versión.
  v_version := public.cambiar_estado_ot(p_ot, p_estado, p_motivo, p_version);
  perform set_config('app.sello_ubicacion', '', true);

  -- También queda como posición del técnico (avisos de llegada y mapa de seguimiento).
  perform public.registrar_ubicacion(v_empresa, round(p_lat, 6), round(p_lng, 6), p_precision, now(), 'accion', coalesce(p_simulada, false));
  return v_version;
end;
$$;

revoke all on function public.cambiar_estado_ot_app(uuid, public.estado_ot, text, integer, numeric, numeric, numeric, boolean) from public, anon;
grant execute on function public.cambiar_estado_ot_app(uuid, public.estado_ot, text, integer, numeric, numeric, numeric, boolean) to authenticated;
revoke all on function privado.sello_ubicacion_historial() from public, anon, authenticated;
