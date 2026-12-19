-- ADR 118: varios tickets del mismo local en una sola OT (nueva o una que todavía no empezó).
-- Cada ticket queda "convertido en OT" con tickets.ot_id = la OT; ordenes_trabajo.ticket_id sigue siendo el primero.

create or replace function public.sumar_tickets_a_ot(p_tickets uuid[], p_ot uuid default null, p_titulo text default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ids     uuid[];
  v_primero public.tickets;
  v_t       public.tickets;
  v_ot      public.ordenes_trabajo;
  v_id      uuid;
  v_nro     bigint;
  v_lista   text := '';
  v_prio    public.prioridad_ot;
  v_area    uuid;
  v_areas   integer;
  v_inmed   boolean;
  v_cant    integer;
begin
  select array_agg(distinct x) into v_ids from unnest(coalesce(p_tickets, '{}')) x where x is not null;
  v_cant := coalesce(array_length(v_ids, 1), 0);
  if v_cant = 0 then
    raise exception 'Elegí al menos un ticket.' using errcode = '22023';
  end if;
  if v_cant > 30 then
    raise exception 'Podés juntar hasta 30 tickets en una OT.' using errcode = '22023';
  end if;

  -- Se bloquean en orden fijo para no trabarse con otro que haga lo mismo.
  perform 1 from public.tickets where id = any (v_ids) order by id for update;
  select * into v_primero from public.tickets where id = any (v_ids) order by numero limit 1;
  if v_primero.id is null
     or (select count(*) from public.tickets where id = any (v_ids)) <> v_cant
     or not privado.tiene_permiso('tickets.gestionar', v_primero.empresa_id, v_primero.local_id)
     or not privado.tiene_permiso('ordenes.crear', v_primero.empresa_id, v_primero.local_id) then
    raise exception 'No tenés permiso para crear la OT de este ticket.' using errcode = '42501';
  end if;
  if exists (select 1 from public.tickets where id = any (v_ids)
             and (empresa_id <> v_primero.empresa_id or local_id <> v_primero.local_id)) then
    raise exception 'Solo se juntan en una OT tickets del mismo local.' using errcode = '22023', hint = 'tickets_otro_local';
  end if;
  if exists (select 1 from public.tickets where id = any (v_ids) and estado not in ('abierto', 'en_revision')) then
    raise exception 'Algún ticket ya no se puede pasar a OT. Volvé a cargar la página.' using errcode = '22023';
  end if;

  select max(urgencia), count(distinct area_gestion_id), min(area_gestion_id::text)::uuid, bool_or(atencion = 'inmediata')
    into v_prio, v_areas, v_area, v_inmed
    from public.tickets where id = any (v_ids);
  if v_areas <> 1 or exists (select 1 from public.tickets where id = any (v_ids) and area_gestion_id is null) then
    v_area := null;
  end if;
  for v_t in select * from public.tickets where id = any (v_ids) order by numero loop
    v_lista := v_lista || case when v_lista = '' then '' else E'\n' end
      || '• TK-' || lpad(v_t.numero::text, 6, '0') || ': ' || v_t.titulo
      || coalesce(' – ' || nullif(btrim(v_t.descripcion), ''), '');
  end loop;

  if p_ot is null then
    insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, tipo, atencion)
    values (v_primero.empresa_id, v_primero.local_id,
            coalesce(left(nullif(btrim(p_titulo), ''), 120),
                     case when v_cant = 1 then v_primero.titulo
                          else left(btrim(v_primero.titulo), 108) || ' y ' || (v_cant - 1) || ' más' end),
            case when v_cant = 1 then v_primero.descripcion else left('Tickets de esta OT:' || E'\n' || v_lista, 4000) end,
            v_prio, coalesce(v_area, case when v_cant = 1 then v_primero.area_gestion_id end), 'correctiva',
            case when v_inmed then 'inmediata'::public.tipo_atencion else 'programada'::public.tipo_atencion end)
    returning * into v_ot;
    update public.ordenes_trabajo set origen = 'ticket', ticket_id = v_primero.id, version = 1 where id = v_ot.id;
  else
    select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
    if v_ot.id is null or v_ot.empresa_id <> v_primero.empresa_id
       or not privado.tiene_permiso('ordenes.crear', v_ot.empresa_id, v_ot.local_id) then
      raise exception 'No tenés permiso para cambiar esa OT.' using errcode = '42501';
    end if;
    if v_ot.local_id <> v_primero.local_id then
      raise exception 'La OT es de otro local.' using errcode = '22023', hint = 'tickets_otro_local';
    end if;
    if v_ot.estado not in ('nueva', 'asignada') then
      raise exception 'Solo se suman tickets a una OT que todavía no empezó.' using errcode = '22023';
    end if;
    update public.ordenes_trabajo
       set descripcion = left(coalesce(nullif(btrim(descripcion), '') || E'\n\n', '') || 'Tickets sumados:' || E'\n' || v_lista, 4000),
           prioridad = greatest(prioridad, v_prio),
           ticket_id = coalesce(ticket_id, v_primero.id),
           origen = case when origen = 'manual' then 'ticket'::public.origen_ot else origen end
     where id = v_ot.id;
  end if;

  insert into public.ot_equipos (empresa_id, ot_id, equipo_id)
  select distinct v_ot.empresa_id, v_ot.id, t.equipo_id
    from public.tickets t
   where t.id = any (v_ids) and t.equipo_id is not null
     and not exists (select 1 from public.ot_equipos x where x.ot_id = v_ot.id and x.equipo_id = t.equipo_id);

  for v_t in select * from public.tickets where id = any (v_ids) order by numero loop
    perform set_config('app.cambio_estado_ticket', 'si', true);
    update public.tickets set estado = 'convertido_en_ot', ot_id = v_ot.id, version = v_t.version where id = v_t.id;
    perform set_config('app.cambio_estado_ticket', '', true);
    perform privado.mensaje_sistema_ticket(v_t.id, v_t.empresa_id,
      case when p_ot is null then 'Se creó la OT-' else 'Se sumó a la OT-' end || lpad(v_ot.numero::text, 6, '0'));
    perform privado.emitir_evento('ticket.estado_cambiado', 'tickets', v_t.id, v_t.empresa_id,
      jsonb_build_object('de', v_t.estado, 'a', 'convertido_en_ot', 'ot', v_ot.id));
  end loop;
  return v_ot.id;
end;
$$;

revoke all on function public.sumar_tickets_a_ot(uuid[], uuid, text) from public, anon;
grant execute on function public.sumar_tickets_a_ot(uuid[], uuid, text) to authenticated;

-- Todos los tickets de la OT siguen a la OT (antes solo el de ordenes_trabajo.ticket_id).
create or replace function privado.ot_a_ticket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t public.tickets;
begin
  if new.estado is not distinct from old.estado or new.estado not in ('validada', 'cancelada') then
    return null;
  end if;
  for v_t in select * from public.tickets where ot_id = new.id and estado = 'convertido_en_ot' order by numero loop
    perform set_config('app.cambio_estado_ticket', 'si', true);
    update public.tickets
       set estado = case when new.estado = 'validada' then 'resuelto'::public.estado_ticket else 'en_revision'::public.estado_ticket end,
           resuelto_en = case when new.estado = 'validada' then now() else null end,
           ot_id = case when new.estado = 'cancelada' then null else ot_id end,
           version = version
     where id = v_t.id;
    perform set_config('app.cambio_estado_ticket', '', true);
    perform privado.mensaje_sistema_ticket(v_t.id, v_t.empresa_id,
      case when new.estado = 'validada' then 'Resuelto: la OT se terminó y se validó'
           else 'La OT se canceló: el ticket vuelve a revisión' end);
    perform privado.emitir_evento('ticket.estado_cambiado', 'tickets', v_t.id, v_t.empresa_id,
      jsonb_build_object('de', 'convertido_en_ot', 'a', case when new.estado = 'validada' then 'resuelto' else 'en_revision' end));
  end loop;
  return null;
end;
$$;

-- Validada la OT: vuelven a operativo los equipos de todos sus tickets de recorrida (ADR 114).
create or replace function privado.equipo_reparado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado = 'validada' and old.estado is distinct from 'validada' then
    update public.equipos e
       set estado = 'operativo'
      from public.tickets t
     where (t.ot_id = new.id or t.id = new.ticket_id) and t.respuesta_id is not null and t.equipo_id = e.id
       and e.estado = 'fuera_de_servicio';
  end if;
  return null;
end;
$$;
