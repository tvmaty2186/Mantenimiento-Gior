-- =====================================================================================
-- Entregar herramientas desde una solicitud (ADR 097)
-- · asignaciones_herramienta.solicitud_id: de qué solicitud salió la entrega.
-- · entregar_herramienta_solicitud: el pañol elige una herramienta disponible y la entrega (asignación o préstamo) a
--   quien es la solicitud, con su firma, como entregar_herramienta. Queda en el historial de la solicitud.
--   Cuando ya se entregaron tantas herramientas como unidades pide la solicitud, queda "Entregada".
-- =====================================================================================

alter table public.asignaciones_herramienta add column solicitud_id uuid references public.solicitudes (id);
create index asignaciones_herramienta_solicitud_idx on public.asignaciones_herramienta (solicitud_id) where solicitud_id is not null;

create or replace function public.entregar_herramienta_solicitud(
  p_solicitud uuid, p_herramienta uuid, p_modalidad text, p_vence timestamptz,
  p_nombre text, p_firma jsonb, p_firma_escrita boolean, p_version integer)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  s          public.solicitudes;
  h          public.herramientas;
  v_id       uuid;
  v_hechas   integer;
  v_faltan   integer;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.tiene_permiso('entregas.registrar', s.empresa_id)
     or not privado.tiene_permiso('herramientas.administrar', s.empresa_id) then
    raise exception 'No tenés permiso para entregar herramientas.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if s.estado <> 'en_panol' then
    raise exception 'La solicitud no está en el pañol.' using errcode = '22023';
  end if;
  select * into h from public.herramientas where id = p_herramienta and empresa_id = s.empresa_id;
  if not found then
    raise exception 'Elegí una herramienta de la empresa.' using errcode = '22023';
  end if;

  v_id := public.entregar_herramienta(h.id, s.para_usuario_id, p_modalidad, p_vence, privado.codigo_solicitud(s.numero),
    s.ot_id, s.local_id, p_nombre, p_firma, p_firma_escrita);
  update public.asignaciones_herramienta set solicitud_id = s.id where id = v_id;

  select count(*)::int into v_hechas from public.asignaciones_herramienta where solicitud_id = s.id;
  select greatest(ceil(coalesce(sum(cantidad), 0))::int, 1) - v_hechas into v_faltan
    from public.solicitud_items where solicitud_id = s.id;

  if v_faltan <= 0 then
    perform privado.liberar_reservas(s.id, 'entregada');
    update public.solicitudes set estado = 'entregada', version = p_version where id = s.id returning * into s;
    perform privado.historial_solicitud(s, 'Herramienta entregada: ' || h.nombre || ' (' || h.codigo || ').');
    perform privado.avisos_solicitud(s, null);
  else
    update public.solicitudes set version = p_version where id = s.id returning * into s;
    perform privado.historial_solicitud(s, 'Herramienta entregada: ' || h.nombre || ' (' || h.codigo || '). Falta'
      || case when v_faltan = 1 then ' 1.' else 'n ' || v_faltan || '.' end);
  end if;
  return v_id;
end;
$$;

revoke all on function public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, text, jsonb, boolean, integer) from public, anon;
grant execute on function public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, text, jsonb, boolean, integer) to authenticated;
