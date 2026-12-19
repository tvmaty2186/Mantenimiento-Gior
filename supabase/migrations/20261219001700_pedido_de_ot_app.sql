-- =====================================================================================
-- El técnico ve en la app lo que mandó el local (ADR 137).
-- · public.pedido_de_ot(p_ot): el pedido que dio origen a la OT (lo que contó el local, contacto, fotos y videos),
--   solo para quien ve esa OT. El técnico sigue sin ver los pedidos en general (no tiene tickets.ver).
-- · Los archivos de ese pedido se pueden abrir (URL firmada) si se ve una OT que salió de él.
-- =====================================================================================

-- Pedidos de los que salió una OT que el usuario ve.
create or replace function privado.ve_ot_del_ticket(p_ticket uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ordenes_trabajo o
    where (o.ticket_id = p_ticket or o.id = (select t.ot_id from public.tickets t where t.id = p_ticket))
      and privado.puede_en_ot('ordenes.ver', o.id));
$$;
revoke all on function privado.ve_ot_del_ticket(uuid) from public, anon;
grant execute on function privado.ve_ot_del_ticket(uuid) to authenticated;

create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    select i.respuesta_id, i.prestada_a into v_resp, v_prestada from public.auditoria_items i where i.id = p_id and i.empresa_id = p_empresa;
    return found and (privado.ve_respuesta_auditoria(v_resp) or v_prestada = auth.uid());
  elsif p_entidad = 'ticket' then
    -- ADR 137: también quien ve la OT que salió del pedido (el técnico asignado).
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa)
       and (privado.puede_ver_ticket(p_id) or privado.ve_ot_del_ticket(p_id));
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  end if;
  return false;
end;
$$;

-- Lo que mandó el local para esta OT; null si la OT no salió de un pedido o no se la ve.
create or replace function public.pedido_de_ot(p_ot uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets;
begin
  if not privado.puede_en_ot('ordenes.ver', p_ot) then
    return null;
  end if;
  select t.* into v_ticket from public.tickets t
   where t.id = (select o.ticket_id from public.ordenes_trabajo o where o.id = p_ot) or t.ot_id = p_ot
   order by t.creado_en
   limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'numero', v_ticket.numero,
    'titulo', v_ticket.titulo,
    'descripcion', v_ticket.descripcion,
    'sintomas', to_jsonb(v_ticket.sintomas),
    'peligros', to_jsonb(v_ticket.peligros),
    'funciona', v_ticket.funciona,
    'afecta_venta', v_ticket.afecta_venta,
    'desde', v_ticket.desde,
    'horario', v_ticket.horario,
    'horario_detalle', v_ticket.horario_detalle,
    'contacto_nombre', v_ticket.contacto_nombre,
    'contacto_telefono', v_ticket.contacto_telefono,
    'archivos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre, 'tipo_mime', a.tipo_mime) order by a.creado_en)
      from public.archivos a
      where a.entidad = 'ticket' and a.entidad_id = v_ticket.id
        and (a.tipo_mime like 'image/%' or a.tipo_mime like 'video/%')), '[]'::jsonb));
end;
$$;
revoke all on function public.pedido_de_ot(uuid) from public, anon;
grant execute on function public.pedido_de_ot(uuid) to authenticated;
