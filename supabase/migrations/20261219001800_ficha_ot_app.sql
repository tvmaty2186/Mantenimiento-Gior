-- =====================================================================================
-- La misma información de la OT en el panel y en la app, y mensajes entre el técnico y el local (ADR 138).
-- · public.ficha_ot_app(p_ot): lo que el panel muestra de la OT y la app no tenía (atención, especialidad,
--   fechas, técnicos, comentarios, fotos y archivos, historial) y la conversación del pedido del local.
-- · El técnico que ve la OT puede leer y escribir en la conversación del pedido del que salió, y mandarle fotos
--   (quedan en "Fotos y archivos" del pedido, en el portal). Sigue sin ver los pedidos en general.
-- · Avisos: cuando el local escribe, les llega a los técnicos de la OT (y abre la OT en la app).
-- =====================================================================================

-- Conversación del pedido: también quien ve la OT que salió de él.
drop policy ticket_mensajes_ver on public.ticket_mensajes;
create policy ticket_mensajes_ver on public.ticket_mensajes for select to authenticated
  using (privado.puede_ver_ticket(ticket_id) or privado.ve_ot_del_ticket(ticket_id));
drop policy ticket_mensajes_crear on public.ticket_mensajes;
create policy ticket_mensajes_crear on public.ticket_mensajes for insert to authenticated
  with check (privado.puede_ver_ticket(ticket_id) or privado.ve_ot_del_ticket(ticket_id));

-- Subir fotos al pedido: también quien ve la OT que salió de él. Lo demás, igual que antes (solicitudes_v2).
create or replace function privado.puede_subir_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.subir', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    return exists (select 1 from public.auditoria_items i join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.id = p_id and i.empresa_id = p_empresa and r.tecnico_id = auth.uid()
                     and r.estado = 'pendiente' and privado.es_miembro(p_empresa));
  elsif p_entidad = 'ticket' then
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

-- Avisos de la conversación: además de lo de antes, si escribe alguien que no es técnico de la OT, les llega a ellos.
create or replace function privado.avisos_ticket_mensaje()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t   public.tickets;
  v_cod text;
  v_ot  uuid;
  v_tec uuid;
begin
  if new.autor_tipo <> 'usuario' then
    return null;
  end if;
  select * into v_t from public.tickets where id = new.ticket_id;
  v_cod := 'TK-' || lpad(v_t.numero::text, 6, '0');
  if new.autor_id is distinct from v_t.creado_por then
    perform privado.notificar(v_t.empresa_id, v_t.creado_por, 'ticket.mensaje', 'Te respondieron en ' || v_cod,
      left(new.texto, 300), '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  else
    perform privado.avisar_con_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id, 'ticket.mensaje',
      'Mensaje nuevo en ' || v_cod, left(new.texto, 300), '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  end if;
  -- ADR 138: los técnicos de la OT que salió del pedido.
  select o.id into v_ot from public.ordenes_trabajo o
   where (o.ticket_id = v_t.id or o.id = v_t.ot_id) and o.estado not in ('validada', 'cancelada')
   order by o.creado_en desc limit 1;
  if v_ot is not null and not exists (select 1 from public.ot_tecnicos x where x.ot_id = v_ot and x.usuario_id = new.autor_id) then
    for v_tec in select x.usuario_id from public.ot_tecnicos x where x.ot_id = v_ot loop
      perform privado.notificar(v_t.empresa_id, v_tec, 'ticket.mensaje', 'El local escribió en ' || v_cod,
        left(new.texto, 300), '/admin/ordenes/' || v_ot, 'ordenes_trabajo', v_ot);
    end loop;
  end if;
  return null;
end;
$$;

-- Lo que el panel muestra de la OT, para la app; null si no se la ve.
create or replace function public.ficha_ot_app(p_ot uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_o       public.ordenes_trabajo;
  v_interno boolean;
  v_ticket  uuid;
begin
  if not privado.puede_en_ot('ordenes.ver', p_ot) then
    return null;
  end if;
  select * into v_o from public.ordenes_trabajo where id = p_ot;
  -- Los comentarios internos, igual que en el panel: solo quien no tiene alcance "propio".
  v_interno := privado.tiene_permiso('ordenes.ver', v_o.empresa_id, v_o.local_id);
  select t.id into v_ticket from public.tickets t
   where t.id = v_o.ticket_id or t.ot_id = p_ot order by t.creado_en limit 1;
  return jsonb_build_object(
    'atencion', v_o.atencion,
    'especialidad', (select a.nombre from public.areas_gestion a where a.id = v_o.area_gestion_id),
    'creada_en', v_o.creado_en,
    'iniciada_en', v_o.iniciada_en,
    'finalizada_en', v_o.finalizada_en,
    'tecnicos', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(u.nombre, ''), '—'), 'principal', x.principal)
                       order by x.principal desc, u.nombre)
      from public.ot_tecnicos x join public.usuarios u on u.id = x.usuario_id where x.ot_id = p_ot), '[]'::jsonb),
    'comentarios', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'texto', c.texto, 'interno', c.interno, 'fecha', c.creado_en,
                                          'por', (select u.nombre from public.usuarios u where u.id = c.creado_por))
                       order by c.creado_en)
      from public.ot_comentarios c where c.ot_id = p_ot and (not c.interno or v_interno)), '[]'::jsonb),
    'archivos', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre, 'tipo_mime', a.tipo_mime, 'fecha', a.creado_en)
                       order by a.creado_en)
      from public.archivos a where a.entidad = 'orden' and a.entidad_id = p_ot), '[]'::jsonb),
    'historial', coalesce((
      select jsonb_agg(jsonb_build_object('de', h.estado_anterior, 'a', h.estado_nuevo, 'motivo', h.motivo, 'fecha', h.creado_en,
                                          'por', (select u.nombre from public.usuarios u where u.id = h.creado_por))
                       order by h.creado_en desc)
      from public.ot_historial h where h.ot_id = p_ot), '[]'::jsonb),
    'ticket_id', v_ticket,
    'mensajes', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'texto', m.texto, 'fecha', m.creado_en,
                                          'sistema', m.autor_tipo <> 'usuario', 'mio', m.autor_id = auth.uid(),
                                          'por', (select u.nombre from public.usuarios u where u.id = m.autor_id))
                       order by m.creado_en)
      from public.ticket_mensajes m where m.ticket_id = v_ticket), '[]'::jsonb));
end;
$$;
revoke all on function public.ficha_ot_app(uuid) from public, anon;
grant execute on function public.ficha_ot_app(uuid) to authenticated;
