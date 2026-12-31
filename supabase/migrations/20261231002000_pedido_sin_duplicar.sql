-- =====================================================================================
-- ADR 192 – Un pedido de materiales de la app entra una sola vez.
-- Si la señal se corta después de que la base creó el pedido y antes de que llegue la respuesta, la app lo vuelve a
-- mandar. Ahora manda siempre el mismo número de operación (public.operaciones, ADR 062) y la base contesta con el
-- pedido que ya creó. Si el pedido se rechaza, no queda nada anotado: se puede corregir y volver a mandar.
-- La app vieja sigue usando crear_solicitud() y crear_solicitud_de_tarea(), que no cambian.
-- =====================================================================================
create or replace function public.pedir_materiales(
  p_operacion uuid,
  p_empresa   uuid,
  p_categoria public.categoria_solicitud,
  p_ot        uuid,
  p_tarea     uuid,
  p_urgente   boolean,
  p_motivo    text,
  p_items     jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_previa public.operaciones;
  v_id     uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que ingresar de nuevo.' using errcode = '42501';
  end if;
  if p_operacion is null then
    raise exception 'Faltan datos del pedido.' using errcode = '22023';
  end if;

  -- Se anota antes de crear: si el mismo pedido llega dos veces a la vez, el segundo espera acá al primero.
  insert into public.operaciones (operacion_id, usuario_id, tipo, estado)
  values (p_operacion, auth.uid(), 'solicitud.crear', 'aplicada')
  on conflict (operacion_id) do nothing;
  if not found then
    select * into v_previa from public.operaciones where operacion_id = p_operacion;
    if v_previa.usuario_id is distinct from auth.uid() or v_previa.tipo <> 'solicitud.crear' then
      raise exception 'Ese pedido no es tuyo.' using errcode = '42501';
    end if;
    return (v_previa.resultado ->> 'solicitud_id')::uuid;
  end if;

  if p_tarea is not null then
    v_id := public.crear_solicitud_de_tarea(p_empresa, p_tarea, p_categoria, p_urgente, p_motivo, p_items);
  else
    v_id := public.crear_solicitud(p_empresa, p_categoria, null, null, p_ot, p_urgente, p_motivo, p_items);
  end if;
  update public.operaciones set resultado = jsonb_build_object('solicitud_id', v_id) where operacion_id = p_operacion;
  return v_id;
end;
$$;
revoke all on function public.pedir_materiales(uuid, uuid, public.categoria_solicitud, uuid, uuid, boolean, text, jsonb) from public, anon;
grant execute on function public.pedir_materiales(uuid, uuid, public.categoria_solicitud, uuid, uuid, boolean, text, jsonb) to authenticated;
