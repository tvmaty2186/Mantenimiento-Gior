-- =====================================================================================
-- ADR 202 – Tickets técnicos: el técnico reporta desde la app un problema que no puede resolver.
-- Es un ticket más (misma lista, misma gestión), pero dice de dónde viene: del portal del local o de un técnico.
-- El encargado del local ve los técnicos solo para saber que ya están avisados: no los firma, no los cierra ni escribe.
-- =====================================================================================

alter table public.tickets
  add column tipo text not null default 'local' check (tipo in ('local', 'tecnico')),
  add column hace_falta text check (hace_falta in ('otro_tecnico', 'proveedor', 'repuesto', 'coordinador')),
  add column reportado_en_ot_id uuid references public.ordenes_trabajo (id) on delete set null;
comment on column public.tickets.tipo is 'De dónde viene (ADR 202): local = del portal o del panel; tecnico = lo encontró un técnico (app o recorrida).';
comment on column public.tickets.hace_falta is 'Qué dice el técnico que hace falta para resolverlo (ADR 202).';
comment on column public.tickets.reportado_en_ot_id is 'La OT en la que estaba cuando lo encontró (ADR 202). No es la OT que lo resuelve (ot_id).';
create index tickets_reportado_en_ot_idx on public.tickets (reportado_en_ot_id) where reportado_en_ot_id is not null;
-- Sin grant de insert ni update: los pone solo la base (reportar_problema y la recorrida).
grant select (tipo, hace_falta, reportado_en_ot_id) on public.tickets to authenticated;

-- Los que salen de una recorrida (ADR 114) también los encontró un técnico.
create function privado.ticket_de_recorrida()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.tipo := 'tecnico';
  return new;
end;
$$;
revoke all on function privado.ticket_de_recorrida() from public;
create trigger de_recorrida before insert on public.tickets
  for each row when (new.respuesta_id is not null) execute function privado.ticket_de_recorrida();
alter table public.tickets disable trigger user;
update public.tickets set tipo = 'tecnico' where respuesta_id is not null;
alter table public.tickets enable trigger user;

-- ¿Puede escribir y sumar fotos? En los técnicos, quien gestiona, quien lo reportó y los técnicos de la OT; el local solo mira.
create function privado.puede_aportar_ticket(p_ticket uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tickets t
    where t.id = p_ticket
      and case when t.tipo = 'tecnico'
            then privado.tiene_permiso('tickets.gestionar', t.empresa_id, t.local_id)
                 or (t.creado_por = auth.uid() and privado.es_miembro(t.empresa_id))
                 or exists (select 1 from public.ordenes_trabajo o
                             where (o.ticket_id = t.id or o.id = t.ot_id) and privado.puede_en_ot('ordenes.ejecutar', o.id))
            else privado.puede_ver_ticket(t.id) or privado.ve_ot_del_ticket(t.id) end);
$$;
revoke all on function privado.puede_aportar_ticket(uuid) from public;
grant execute on function privado.puede_aportar_ticket(uuid) to authenticated;

-- Las fotos del problema: las ve también el técnico que lo reportó, aunque no tenga permisos de tickets.
create function privado.es_problema_propio(p_ticket uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.tickets t
                 where t.id = p_ticket and t.tipo = 'tecnico' and t.creado_por = auth.uid() and privado.es_miembro(t.empresa_id));
$$;
revoke all on function privado.es_problema_propio(uuid) from public;
grant execute on function privado.es_problema_propio(uuid) to authenticated;

drop policy ticket_mensajes_crear on public.ticket_mensajes;
create policy ticket_mensajes_crear on public.ticket_mensajes for insert to authenticated
  with check (privado.puede_aportar_ticket(ticket_id));

CREATE OR REPLACE FUNCTION privado.puede_subir_entidad(p_entidad text, p_id uuid, p_empresa uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
       and privado.puede_aportar_ticket(p_id);
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  elsif p_entidad = 'articulo' then
    return exists (select 1 from public.articulos x where x.id = p_id and x.empresa_id = p_empresa)
       and privado.tiene_permiso('articulos.administrar', p_empresa);
  elsif p_entidad = 'herramienta' then
    return exists (select 1 from public.herramientas h where h.id = p_id and h.empresa_id = p_empresa)
       and privado.tiene_permiso('herramientas.administrar', p_empresa);
  end if;
  return false;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
  v_vehiculo uuid;
  v_activo boolean;
begin
  if p_entidad = 'documento' then
    select d.local_id, d.vehiculo_id, d.activo into v_local, v_vehiculo, v_activo
      from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    -- ADR 174: los papeles del vehículo, también quien lo tiene ahora.
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa)
                      or (v_activo and privado.tiene_el_vehiculo(v_vehiculo)));
  elsif p_entidad = 'auditoria_item' then
    select i.respuesta_id, i.prestada_a into v_resp, v_prestada from public.auditoria_items i where i.id = p_id and i.empresa_id = p_empresa;
    if not found then
      return false;
    end if;
    -- ADR 163: si esa foto es la de una herramienta, la ve quien ve la herramienta.
    return privado.ve_respuesta_auditoria(v_resp) or coalesce(v_prestada = auth.uid(), false) or exists (
      select 1 from public.archivos a join public.herramientas h on h.foto_archivo_id = a.id
      where a.entidad = 'auditoria_item' and a.entidad_id = p_id and h.empresa_id = p_empresa
        and privado.ve_herramienta(h.id, p_empresa));
  elsif p_entidad = 'ticket' then
    -- ADR 137: también quien ve la OT que salió del pedido (el técnico asignado).
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa)
       and (privado.puede_ver_ticket(p_id) or privado.ve_ot_del_ticket(p_id) or privado.es_problema_propio(p_id));
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  elsif p_entidad = 'articulo' then
    -- Quien ve el stock y quien puede pedir (mismo catálogo que catalogo_solicitudes).
    return exists (select 1 from public.articulos x where x.id = p_id and x.empresa_id = p_empresa)
       and (privado.tiene_permiso('stock.ver', p_empresa)
            or privado.tiene_permiso('articulos.administrar', p_empresa)
            or privado.tiene_permiso('solicitudes.crear', p_empresa, null, auth.uid())
            or privado.tiene_permiso('solicitudes.ver', p_empresa, null, auth.uid()));
  elsif p_entidad = 'herramienta' then
    return exists (select 1 from public.herramientas h where h.id = p_id and h.empresa_id = p_empresa)
       and privado.ve_herramienta(p_id, p_empresa);
  end if;
  return false;
end;
$function$;

-- Un problema técnico lo cierra o lo reabre quien gestiona, no el local.
CREATE OR REPLACE FUNCTION public.cambiar_estado_ticket(p_ticket uuid, p_estado estado_ticket, p_motivo text, p_version integer, p_unido_a uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t       public.tickets;
  v_motivo  text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_gestion boolean;
  v_local   boolean;
  v_destino public.tickets;
begin
  select * into v_t from public.tickets where id = p_ticket for update;
  if v_t.id is null or not privado.tiene_permiso('tickets.ver', v_t.empresa_id, v_t.local_id, v_t.creado_por) then
    raise exception 'No tenés permiso para cambiar este ticket.' using errcode = '42501';
  end if;
  if v_t.version <> p_version then
    raise exception 'El ticket fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  v_gestion := privado.tiene_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id);
  v_local := v_t.tipo = 'local' and (privado.tiene_permiso('tickets.crear', v_t.empresa_id, v_t.local_id) or v_t.creado_por = auth.uid());

  if v_t.estado = 'abierto' and p_estado = 'en_revision' then
    if not v_gestion then raise exception 'No tenés permiso para revisar tickets.' using errcode = '42501'; end if;
  elsif v_t.estado in ('abierto', 'en_revision') and p_estado = 'rechazado' then
    if not v_gestion then raise exception 'No tenés permiso para rechazar tickets.' using errcode = '42501'; end if;
    if v_motivo is null or length(v_motivo) < 3 then
      raise exception 'Contá el motivo del rechazo.' using errcode = '22023';
    end if;
  elsif v_t.estado in ('abierto', 'en_revision') and p_estado = 'unido' then
    if not v_gestion then raise exception 'No tenés permiso para unir tickets.' using errcode = '42501'; end if;
    select * into v_destino from public.tickets where id = p_unido_a;
    if v_destino.id is null or v_destino.empresa_id <> v_t.empresa_id or v_destino.id = v_t.id
       or v_destino.estado in ('rechazado', 'unido', 'cerrado') then
      raise exception 'Elegí un ticket abierto de la misma empresa para unirlo.' using errcode = '22023';
    end if;
  elsif v_t.estado = 'resuelto' and p_estado in ('cerrado', 'en_revision') then
    if not (v_gestion or v_local) then raise exception 'No tenés permiso para cerrar este ticket.' using errcode = '42501'; end if;
    if p_estado = 'en_revision' then
      if v_motivo is null or length(v_motivo) < 3 then
        raise exception 'Contá por qué sigue el problema.' using errcode = '22023';
      end if;
      if v_t.resuelto_en < now() - interval '7 days' then
        raise exception 'Pasaron más de 7 días: creá un ticket nuevo.' using errcode = '22023';
      end if;
    end if;
  else
    raise exception 'Ese cambio de estado no está permitido.' using errcode = '22023';
  end if;

  perform set_config('app.cambio_estado_ticket', 'si', true);
  update public.tickets
     set estado = p_estado,
         motivo = case when p_estado in ('rechazado', 'unido', 'en_revision') then v_motivo else motivo end,
         unido_a_id = case when p_estado = 'unido' then p_unido_a else unido_a_id end,
         version = p_version
   where id = p_ticket;
  perform set_config('app.cambio_estado_ticket', '', true);

  perform privado.mensaje_sistema_ticket(p_ticket, v_t.empresa_id,
    case when v_t.estado = 'resuelto' and p_estado = 'en_revision' then 'Reabierto'
         when p_estado = 'unido' then 'Unido al ticket TK-' || lpad(v_destino.numero::text, 6, '0')
         else privado.texto_estado_ticket(p_estado) end
    || coalesce(': ' || v_motivo, ''));
  perform privado.emitir_evento('ticket.estado_cambiado', 'tickets', p_ticket, v_t.empresa_id,
    jsonb_build_object('de', v_t.estado, 'a', p_estado));
  return p_version + 1;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisos_ticket()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_loc text;
  v_cod text := 'TK-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/tickets/' || new.id;
  -- ADR 202: un problema que reportó un técnico desde la app dice quién lo encontró.
  v_tec boolean := new.hace_falta is not null;
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if tg_op = 'INSERT' then
    perform privado.avisar_con_permiso('tickets.gestionar', new.empresa_id, new.local_id, 'ticket.nuevo',
      case when v_tec and new.atencion = 'inmediata' then 'Problema urgente: ' when v_tec then 'Problema: '
           when new.atencion = 'inmediata' then 'Ticket urgente: ' else 'Ticket nuevo: ' end || new.titulo,
      coalesce(v_loc, 'Sin local') || case when v_tec then ' · lo encontró ' || privado.nombre_persona(new.creado_por) else '' end || ' · ' || v_cod, v_enl, 'tickets', new.id);
  elsif new.estado is distinct from old.estado and new.creado_por is distinct from auth.uid()
        -- "Con OT" y "OT nueva en tu local" son la misma noticia: si ya le llegó una, no va la otra (ADR 158).
        and not (new.estado = 'convertido_en_ot' and exists (
              select 1 from public.notificaciones n
               where n.entidad_id = new.ot_id and n.usuario_id = new.creado_por and n.tipo in ('local.ot_nueva', 'local.urgencia'))) then
    perform privado.notificar(new.empresa_id, new.creado_por, 'ticket.estado',
      case new.estado
        when 'abierto' then 'Reabierto: ' when 'en_revision' then 'En revisión: ' when 'convertido_en_ot' then 'Armamos el trabajo: '
        when 'resuelto' then 'Resuelto: ' when 'cerrado' then 'Cerrado: ' when 'rechazado' then 'Rechazado: '
        else 'Unido a otro pedido: ' end || new.titulo,
      coalesce(v_loc, 'Sin local') || ' · ' || v_cod, v_enl, 'tickets', new.id);
  end if;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisos_ticket_mensaje()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    perform privado.notificar(v_t.empresa_id, v_t.creado_por, 'ticket.mensaje', 'Te respondieron: ' || v_t.titulo,
      left(new.texto, 280) || ' · ' || v_cod, '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  else
    perform privado.avisar_con_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id, 'ticket.mensaje',
      'Mensaje nuevo: ' || v_t.titulo, left(new.texto, 280) || ' · ' || v_cod, '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  end if;
  -- ADR 138: los técnicos de la OT que salió del pedido.
  select o.id into v_ot from public.ordenes_trabajo o
   where (o.ticket_id = v_t.id or o.id = v_t.ot_id) and o.estado not in ('validada', 'cancelada')
   order by o.creado_en desc limit 1;
  if v_ot is not null and not exists (select 1 from public.ot_tecnicos x where x.ot_id = v_ot and x.usuario_id = new.autor_id) then
    for v_tec in select x.usuario_id from public.ot_tecnicos x where x.ot_id = v_ot loop
      perform privado.notificar(v_t.empresa_id, v_tec, 'ticket.mensaje', case when v_t.tipo = 'tecnico' then 'Mensaje nuevo: ' else 'El local escribió: ' end || v_t.titulo,
        left(new.texto, 280) || ' · ' || v_cod, '/admin/ordenes/' || v_ot, 'ordenes_trabajo', v_ot);
    end loop;
  end if;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.ticket_al_despacho()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cfg public.config_despacho;
  v_t   public.tickets;
  v_ot  uuid;
  v_nro bigint;
begin
  -- ADR 202: qué hacer con lo que reporta un técnico lo decide una persona, no el despacho automático.
  if new.hace_falta is not null then
    return null;
  end if;
  select * into v_cfg from public.config_despacho where empresa_id = new.empresa_id;
  select * into v_t from public.tickets where id = new.id for update;
  if v_cfg.modo is distinct from 'automatico' or not v_cfg.tickets_a_ot
     or v_t.area_gestion_id is null or v_t.estado <> 'abierto' then
    return null;
  end if;
  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, tipo, atencion)
  values (v_t.empresa_id, v_t.local_id, v_t.titulo, v_t.descripcion, v_t.urgencia, v_t.area_gestion_id, 'correctiva', v_t.atencion)
  returning id, numero into v_ot, v_nro;
  update public.ordenes_trabajo set origen = 'ticket', ticket_id = v_t.id where id = v_ot;
  if v_t.equipo_id is not null then
    insert into public.ot_equipos (empresa_id, ot_id, equipo_id) values (v_t.empresa_id, v_ot, v_t.equipo_id);
  end if;
  perform set_config('app.cambio_estado_ticket', 'si', true);
  update public.tickets set estado = 'convertido_en_ot', ot_id = v_ot, version = v_t.version where id = v_t.id;
  perform set_config('app.cambio_estado_ticket', '', true);
  perform privado.mensaje_sistema_ticket(v_t.id, v_t.empresa_id, 'Se creó la OT-' || lpad(v_nro::text, 6, '0') || ' automáticamente');
  perform privado.emitir_evento('ticket.estado_cambiado', 'tickets', v_t.id, v_t.empresa_id,
    jsonb_build_object('de', 'abierto', 'a', 'convertido_en_ot', 'ot', v_ot, 'automatico', true));
  perform privado.despachar_ot(v_ot);
  return null;
end;
$function$;

-- El técnico avisa de un problema que no puede resolver. Repetir la operación devuelve el mismo ticket (ADR 192).
create function public.reportar_problema(
  p_operacion   uuid,
  p_empresa     uuid,
  p_local       uuid,
  p_equipo      uuid,
  p_ot          uuid,
  p_titulo      text,
  p_descripcion text,
  p_urgencia    public.prioridad_ot,
  p_hace_falta  text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_previa public.operaciones;
  v_texto  text := btrim(coalesce(p_descripcion, ''));
  v_titulo text := left(btrim(coalesce(nullif(btrim(p_titulo), ''), p_descripcion, '')), 120);
  v_local  uuid := p_local;
  v_ot     public.ordenes_trabajo;
  v_id     uuid;
begin
  if auth.uid() is null then
    raise exception 'Tenés que ingresar de nuevo.' using errcode = '42501';
  end if;
  if not privado.tiene_permiso('informe_diario.cargar', p_empresa, null, auth.uid()) then
    raise exception 'No tenés permiso para reportar problemas.' using errcode = '42501';
  end if;
  if p_operacion is null or p_urgencia is null then
    raise exception 'Faltan datos del problema.' using errcode = '22023';
  end if;

  insert into public.operaciones (operacion_id, usuario_id, tipo, estado)
  values (p_operacion, auth.uid(), 'problema.reportar', 'aplicada')
  on conflict (operacion_id) do nothing;
  if not found then
    select * into v_previa from public.operaciones where operacion_id = p_operacion;
    if v_previa.usuario_id is distinct from auth.uid() or v_previa.tipo <> 'problema.reportar' then
      raise exception 'Ese problema no lo reportaste vos.' using errcode = '42501';
    end if;
    return (v_previa.resultado ->> 'ticket_id')::uuid;
  end if;

  if p_ot is not null then
    select * into v_ot from public.ordenes_trabajo where id = p_ot and empresa_id = p_empresa;
    if v_ot.id is null or not privado.puede_en_ot('ordenes.ver', p_ot) then
      raise exception 'No tenés permiso para ver esa OT.' using errcode = '42501';
    end if;
    v_local := v_ot.local_id;
  end if;
  if v_local is null or not exists (select 1 from public.locales l where l.id = v_local and l.empresa_id = p_empresa and l.activo) then
    raise exception 'Elegí el local.' using errcode = '22023';
  end if;
  if p_equipo is not null and not exists (
       select 1 from public.equipos e where e.id = p_equipo and e.empresa_id = p_empresa and e.local_id = v_local) then
    raise exception 'El equipo no es de ese local.' using errcode = '22023';
  end if;
  if length(v_texto) < 3 or length(v_texto) > 4000 then
    raise exception 'Contá qué pasa.' using errcode = '22023';
  end if;
  if p_hace_falta is null or p_hace_falta not in ('otro_tecnico', 'proveedor', 'repuesto', 'coordinador') then
    raise exception 'Elegí qué hace falta.' using errcode = '22023';
  end if;

  insert into public.tickets (empresa_id, local_id, equipo_id, area_gestion_id, titulo, descripcion, urgencia, atencion,
                              tipo, hace_falta, reportado_en_ot_id)
  values (p_empresa, v_local, p_equipo, (select e.area_gestion_id from public.equipos e where e.id = p_equipo), v_titulo, v_texto,
          p_urgencia, case when p_urgencia = 'urgente' then 'inmediata' else 'programada' end::public.tipo_atencion,
          'tecnico', p_hace_falta, p_ot)
  returning id into v_id;
  update public.operaciones set resultado = jsonb_build_object('ticket_id', v_id) where operacion_id = p_operacion;
  return v_id;
end;
$$;
revoke all on function public.reportar_problema(uuid, uuid, uuid, uuid, uuid, text, text, public.prioridad_ot, text) from public, anon;
grant execute on function public.reportar_problema(uuid, uuid, uuid, uuid, uuid, text, text, public.prioridad_ot, text) to authenticated;

-- Lo que ya está avisado en el local, para que el técnico no lo repita. Sin nombres ni contactos.
create function public.problemas_abiertos_del_local(p_empresa uuid, p_local uuid)
returns table (id uuid, numero bigint, titulo text, equipo_id uuid, tipo text, estado public.estado_ticket, creado_en timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select t.id, t.numero::bigint, t.titulo, t.equipo_id, t.tipo, t.estado, t.creado_en
    from public.tickets t
   where t.empresa_id = p_empresa and t.local_id = p_local
     and t.estado in ('abierto', 'en_revision', 'convertido_en_ot')
     and privado.tiene_permiso('informe_diario.cargar', p_empresa, null, auth.uid())
   order by t.creado_en desc;
$$;
revoke all on function public.problemas_abiertos_del_local(uuid, uuid) from public, anon;
grant execute on function public.problemas_abiertos_del_local(uuid, uuid) to authenticated;

-- La app dice "Lo que encontró un técnico" en vez de "Lo que contó el local".
CREATE OR REPLACE FUNCTION public.pedido_de_ot(p_ot uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'tipo', v_ticket.tipo,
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
$function$;

CREATE OR REPLACE FUNCTION public.informe_diario(p_empresa uuid, p_usuario uuid, p_fecha date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
begin
  if not privado.tiene_permiso('informe_diario.ver', p_empresa, null, p_usuario) then
    raise exception 'No tenés permiso para ver este informe.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'fecha', p_fecha,
    'tecnico', (select coalesce(nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre')
                from public.usuarios u where u.id = p_usuario),
    'tareas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'local_id', t.local_id, 'local', l.nombre, 'lugar', t.lugar,
               'descripcion', t.descripcion, 'version', t.version, 'creado_en', t.creado_en,
               'materiales', t.materiales,
               -- Tarea de cuadrilla (ADR 154): quién la cargó (null = él) y con quiénes la hizo.
               'cargada_por', case when t.usuario_id <> p_usuario then privado.nombre_persona(t.usuario_id) end,
               'con', coalesce((select jsonb_agg(privado.nombre_persona(x.u) order by privado.nombre_persona(x.u))
                                from (select t.usuario_id as u union
                                      select p.usuario_id from public.tarea_participantes p where p.tarea_id = t.id) x
                                where x.u <> p_usuario), '[]'::jsonb)) order by t.creado_en)
      from public.tareas_diarias t
      left join public.locales l on l.id = t.local_id
      where t.empresa_id = p_empresa and t.fecha = p_fecha
        and (t.usuario_id = p_usuario
             or exists (select 1 from public.tarea_participantes p where p.tarea_id = t.id and p.usuario_id = p_usuario))), '[]'::jsonb),
    -- Con quién anduvo y en qué horario (ADR 154).
    'cuadrillas', coalesce((
      select jsonb_agg(jsonb_build_object('numero', c.numero, 'desde', i.desde, 'hasta', i.hasta,
               'con', coalesce((select jsonb_agg(distinct privado.nombre_persona(x.usuario_id))
                                from public.cuadrilla_integrantes x
                                where x.cuadrilla_id = i.cuadrilla_id and x.usuario_id <> p_usuario and x.estado = 'confirmado'
                                  and x.desde < coalesce(i.hasta, 'infinity') and coalesce(x.hasta, 'infinity') > i.desde), '[]'::jsonb))
             order by i.desde)
      from public.cuadrilla_integrantes i
      join public.cuadrillas c on c.id = i.cuadrilla_id
      where i.empresa_id = p_empresa and i.usuario_id = p_usuario and i.fecha = p_fecha and i.estado = 'confirmado'), '[]'::jsonb),
    'ordenes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'numero', o.numero, 'titulo', o.titulo, 'tipo', o.tipo, 'origen', o.origen,
               'estado', o.estado, 'local', l.nombre, 'de_ticket', o.ticket_id is not null,
               'programada_para', o.programada_para, 'iniciada_en', o.iniciada_en, 'finalizada_en', o.finalizada_en)
             order by coalesce(o.iniciada_en, o.programada_para, o.creado_en))
      from public.ordenes_trabajo o
      join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = p_usuario
      left join public.locales l on l.id = o.local_id
      where o.empresa_id = p_empresa
        and ((o.programada_para at time zone v_tz)::date = p_fecha
          or (o.iniciada_en at time zone v_tz)::date = p_fecha
          or (o.finalizada_en at time zone v_tz)::date = p_fecha
          or exists (select 1 from public.ot_historial h
                     where h.ot_id = o.id and h.creado_por = p_usuario and (h.creado_en at time zone v_tz)::date = p_fecha))),
      '[]'::jsonb),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', v.tipo, 'local_id', v.local_id, 'local', l.nombre,
               'registrada_en', v.registrada_en, 'origen', v.origen)
             order by v.registrada_en, v.recibida_en)
      from public.visitas_local v
      left join public.locales l on l.id = v.local_id
      where v.empresa_id = p_empresa and v.usuario_id = p_usuario and (v.registrada_en at time zone v_tz)::date = p_fecha),
      '[]'::jsonb),
    -- Problemas que reportó desde la app (ADR 202): los de ese día y, en el informe de hoy, los de antes sin terminar.
    'problemas', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'numero', t.numero, 'titulo', t.titulo, 'descripcion', t.descripcion,
               'local', l.nombre, 'equipo', q.nombre, 'urgencia', t.urgencia, 'hace_falta', t.hace_falta, 'estado', t.estado,
               'motivo', t.motivo, 'ot_numero', o.numero, 'creado_en', t.creado_en,
               'de_antes', (t.creado_en at time zone v_tz)::date <> p_fecha)
             order by t.creado_en desc)
      from public.tickets t
      left join public.locales l on l.id = t.local_id
      left join public.equipos q on q.id = t.equipo_id
      left join public.ordenes_trabajo o on o.id = t.ot_id
      where t.empresa_id = p_empresa and t.creado_por = p_usuario and t.hace_falta is not null
        and ((t.creado_en at time zone v_tz)::date = p_fecha
          or (p_fecha = privado.hoy_ar() and (t.creado_en at time zone v_tz)::date < p_fecha
              and t.estado in ('abierto', 'en_revision', 'convertido_en_ot')))), '[]'::jsonb),
    -- Lo usado ese día: en las OT que cerró (ADR 149) y en las tareas que cargó él (las de un compañero de cuadrilla
    -- cuentan una sola vez, en el informe de quien la cargó; acá se ven en la tarea).
    'materiales', coalesce((
      select jsonb_agg(jsonb_build_object('descripcion', m.descripcion, 'unidad', m.unidad, 'cantidad', m.cantidad,
               'ot_id', m.ot_id, 'ot_numero', m.ot_numero, 'tarea', m.tarea, 'local', m.local, 'hora', m.hora)
             order by m.hora, m.orden)
      from (
        select u.descripcion, u.unidad, u.cantidad, o.id as ot_id, o.numero as ot_numero, null::text as tarea,
               l.nombre as local, c.creado_en as hora, u.orden::integer as orden
        from public.cierres_ot c
        join public.ot_materiales_usados u on u.cierre_id = c.id
        join public.ordenes_trabajo o on o.id = c.ot_id
        left join public.locales l on l.id = o.local_id
        where c.empresa_id = p_empresa and c.tecnico_id = p_usuario and (c.creado_en at time zone v_tz)::date = p_fecha
        union all
        select x.value ->> 'descripcion', x.value ->> 'unidad', (x.value ->> 'cantidad')::numeric, null, null,
               t.descripcion, coalesce(l.nombre, t.lugar), t.creado_en, x.ordinality::integer
        from public.tareas_diarias t
        cross join lateral jsonb_array_elements(t.materiales) with ordinality x
        left join public.locales l on l.id = t.local_id
        where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = p_fecha
      ) m), '[]'::jsonb),
    -- Lo que pidió (o se pidió para él) ese día, con la tarea propia de la que salió (ADR 151).
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'numero', s.numero, 'categoria', s.categoria, 'estado', s.estado,
               'motivo', s.motivo, 'urgente', s.urgente, 'creado_en', s.creado_en, 'ot_numero', o.numero,
               'tarea_id', s.tarea_id, 'tarea', td.descripcion,
               'detalle', (select string_agg(concat(replace(rtrim(rtrim(i.cantidad::text, '0'), '.'), '.', ','), ' ', i.unidad, ' ', i.descripcion), ', '
                                             order by i.orden)
                           from public.solicitud_items i where i.solicitud_id = s.id))
             order by s.creado_en)
      from public.solicitudes s
      left join public.ordenes_trabajo o on o.id = s.ot_id
      left join public.tareas_diarias td on td.id = s.tarea_id
      where s.empresa_id = p_empresa
        and (((s.solicitante_id = p_usuario or s.para_usuario_id = p_usuario) and (s.creado_en at time zone v_tz)::date = p_fecha)
          -- La pedida desde una tarea de este día (por ejemplo, cargada al día siguiente) también es de este día,
          -- igual que la de una tarea compartida con la cuadrilla.
          or (td.fecha = p_fecha and (td.usuario_id = p_usuario
              or exists (select 1 from public.tarea_participantes p where p.tarea_id = td.id and p.usuario_id = p_usuario))))), '[]'::jsonb));
end;
$function$;

-- El coordinador regional gestiona los tickets de sus locales (los dos tipos) y arma la OT, con sus formularios.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, x.codigo, x.alcance::public.alcance_permiso
from public.roles p
join public.roles r on r.id = p.id or r.plantilla_origen_id = p.id
cross join (values ('tickets.gestionar', 'locales_asignados'), ('ordenes.crear', 'locales_asignados'), ('formularios.ver', 'empresa')) x (codigo, alcance)
where p.es_plantilla and p.nombre = 'Coordinador regional'
on conflict do nothing;
