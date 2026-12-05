-- =====================================================================================
-- Fase 5 – Tickets de locales (ADR 017, doc 07 §2).
-- · El encargado crea el ticket en su local: qué pasa, especialidad que necesita (área), equipo y urgencia.
-- · Administración lo revisa, lo convierte en OT, lo rechaza o lo une a otro (con motivo).
-- · Cuando la OT se valida, el ticket queda resuelto; el encargado lo cierra o lo reabre (7 días).
-- · ticket_mensajes: hilo inmutable entre el local y administración; los cambios de estado quedan como
--   mensajes del sistema (y más adelante, del agente de IA).
-- =====================================================================================

create type public.estado_ticket as enum
  ('abierto', 'en_revision', 'convertido_en_ot', 'resuelto', 'cerrado', 'rechazado', 'unido');

create table public.tickets (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  numero          bigint not null,
  local_id        uuid not null references public.locales (id),
  equipo_id       uuid references public.equipos (id),
  area_gestion_id uuid references public.areas_gestion (id),
  titulo          text not null check (length(trim(titulo)) between 1 and 120),
  descripcion     text check (descripcion is null or length(descripcion) <= 4000),
  urgencia        public.prioridad_ot not null default 'media',
  estado          public.estado_ticket not null default 'abierto',
  ot_id           uuid references public.ordenes_trabajo (id),
  unido_a_id      uuid references public.tickets (id),
  motivo          text check (motivo is null or length(motivo) <= 500),
  resuelto_en     timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, numero)
);
create index tickets_empresa_estado_idx on public.tickets (empresa_id, estado, creado_en desc);
create index tickets_local_idx on public.tickets (local_id);
create index tickets_ot_idx on public.tickets (ot_id) where ot_id is not null;

create table public.ticket_mensajes (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  ticket_id  uuid not null references public.tickets (id),
  autor_id   uuid,
  autor_tipo text not null default 'usuario' check (autor_tipo in ('usuario', 'sistema', 'agente_ia')),
  texto      text not null check (length(trim(texto)) between 1 and 2000),
  creado_en  timestamptz not null default now()
);
create index ticket_mensajes_ticket_idx on public.ticket_mensajes (ticket_id, creado_en);

-- La OT recuerda de qué ticket salió.
alter table public.ordenes_trabajo add column ticket_id uuid references public.tickets (id);
create index ordenes_ticket_idx on public.ordenes_trabajo (ticket_id) where ticket_id is not null;

-- -------------------------------------------------------------------------------------
-- Ayudas
-- -------------------------------------------------------------------------------------
create or replace function privado.puede_ver_ticket(p_ticket uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tickets t
    where t.id = p_ticket and privado.tiene_permiso('tickets.ver', t.empresa_id, t.local_id, t.creado_por));
$$;

-- Mensaje del sistema en el hilo (cambios de estado).
create or replace function privado.mensaje_sistema_ticket(p_ticket uuid, p_empresa uuid, p_texto text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform set_config('app.mensaje_sistema', 'si', true);
  insert into public.ticket_mensajes (empresa_id, ticket_id, autor_id, autor_tipo, texto)
  values (p_empresa, p_ticket, auth.uid(), 'sistema', left(p_texto, 2000));
  perform set_config('app.mensaje_sistema', '', true);
end;
$$;

create or replace function privado.texto_estado_ticket(p public.estado_ticket)
returns text
language sql immutable
set search_path = ''
as $$
  select case p
    when 'abierto' then 'Abierto' when 'en_revision' then 'En revisión' when 'convertido_en_ot' then 'Con OT'
    when 'resuelto' then 'Resuelto' when 'cerrado' then 'Cerrado' when 'rechazado' then 'Rechazado'
    when 'unido' then 'Unido a otro' end;
$$;

-- -------------------------------------------------------------------------------------
-- Reglas al guardar
-- -------------------------------------------------------------------------------------
create or replace function privado.validar_ticket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_flag boolean := coalesce(current_setting('app.cambio_estado_ticket', true), '') = 'si';
begin
  if tg_op = 'INSERT' then
    new.numero := privado.siguiente_numero(new.empresa_id, 'ticket');
    new.estado := 'abierto';
    new.ot_id := null;
    new.unido_a_id := null;
    new.motivo := null;
    new.resuelto_en := null;
  else
    if new.empresa_id is distinct from old.empresa_id or new.numero is distinct from old.numero
       or new.local_id is distinct from old.local_id then
      raise exception 'La empresa, el número y el local de un ticket no se pueden cambiar.' using errcode = '42501';
    end if;
    if not v_flag and (new.estado is distinct from old.estado or new.ot_id is distinct from old.ot_id
                       or new.unido_a_id is distinct from old.unido_a_id or new.motivo is distinct from old.motivo
                       or new.resuelto_en is distinct from old.resuelto_en) then
      raise exception 'El estado de un ticket se cambia con las acciones del ticket.' using errcode = '42501';
    end if;
    if not v_flag and old.estado in ('cerrado', 'rechazado', 'unido') then
      raise exception 'Un ticket cerrado, rechazado o unido ya no se puede modificar.' using errcode = '22023';
    end if;
  end if;
  if not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del ticket.' using errcode = '23514', hint = 'local_otra_empresa';
  end if;
  if new.equipo_id is not null and not exists (
       select 1 from public.equipos e where e.id = new.equipo_id and e.local_id = new.local_id) then
    raise exception 'El equipo no es de ese local.' using errcode = '23514', hint = 'equipo_otro_local';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'La especialidad no es de la empresa.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;
  return new;
end;
$$;

create or replace function privado.ticket_creado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.emitir_evento('ticket.creado', 'tickets', new.id, new.empresa_id,
    jsonb_build_object('local', new.local_id, 'area', new.area_gestion_id, 'urgencia', new.urgencia));
  return null;
end;
$$;

-- Mensajes: autor = quien escribe; solo el sistema escribe mensajes del sistema.
create or replace function privado.validar_mensaje_ticket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.mensaje_sistema', true), '') <> 'si' then
    new.autor_id := auth.uid();
    new.autor_tipo := 'usuario';
  end if;
  if not exists (select 1 from public.tickets t where t.id = new.ticket_id and t.empresa_id = new.empresa_id) then
    raise exception 'El ticket no es de la empresa.' using errcode = '23514';
  end if;
  new.creado_en := now();
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Cambios de estado
-- -------------------------------------------------------------------------------------
--  abierto → en_revision                 tickets.gestionar
--  abierto | en_revision → rechazado     tickets.gestionar, motivo
--  abierto | en_revision → unido         tickets.gestionar, ticket destino
--  resuelto → cerrado                    tickets.gestionar o quien puede crear tickets en el local
--  resuelto → en_revision (reabrir)      igual que cerrar, motivo, hasta 7 días después de resuelto
create or replace function public.cambiar_estado_ticket(
  p_ticket uuid, p_estado public.estado_ticket, p_motivo text, p_version integer, p_unido_a uuid default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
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
  v_local := privado.tiene_permiso('tickets.crear', v_t.empresa_id, v_t.local_id) or v_t.creado_por = auth.uid();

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
$$;

-- Convierte el ticket en una OT correctiva (con su equipo y especialidad). Devuelve el id de la OT.
create or replace function public.convertir_ticket_en_ot(
  p_ticket uuid, p_version integer, p_titulo text default null, p_prioridad public.prioridad_ot default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t  public.tickets;
  v_ot uuid;
  v_nro bigint;
begin
  select * into v_t from public.tickets where id = p_ticket for update;
  if v_t.id is null
     or not privado.tiene_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id)
     or not privado.tiene_permiso('ordenes.crear', v_t.empresa_id, v_t.local_id) then
    raise exception 'No tenés permiso para crear la OT de este ticket.' using errcode = '42501';
  end if;
  if v_t.version <> p_version then
    raise exception 'El ticket fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v_t.estado not in ('abierto', 'en_revision') then
    raise exception 'Este ticket ya no se puede convertir en OT.' using errcode = '22023';
  end if;

  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, tipo)
  values (v_t.empresa_id, v_t.local_id, coalesce(nullif(btrim(p_titulo), ''), v_t.titulo), v_t.descripcion,
          coalesce(p_prioridad, v_t.urgencia), v_t.area_gestion_id, 'correctiva')
  returning id, numero into v_ot, v_nro;
  update public.ordenes_trabajo set origen = 'ticket', ticket_id = v_t.id, version = 1 where id = v_ot;
  if v_t.equipo_id is not null then
    insert into public.ot_equipos (empresa_id, ot_id, equipo_id) values (v_t.empresa_id, v_ot, v_t.equipo_id);
  end if;

  perform set_config('app.cambio_estado_ticket', 'si', true);
  update public.tickets set estado = 'convertido_en_ot', ot_id = v_ot, version = p_version where id = p_ticket;
  perform set_config('app.cambio_estado_ticket', '', true);
  perform privado.mensaje_sistema_ticket(p_ticket, v_t.empresa_id, 'Se creó la OT-' || lpad(v_nro::text, 6, '0'));
  perform privado.emitir_evento('ticket.estado_cambiado', 'tickets', p_ticket, v_t.empresa_id,
    jsonb_build_object('de', v_t.estado, 'a', 'convertido_en_ot', 'ot', v_ot));
  return v_ot;
end;
$$;

-- El ticket sigue a su OT: validada → resuelto; cancelada → vuelve a revisión.
create or replace function privado.ot_a_ticket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t public.tickets;
begin
  if new.ticket_id is null or new.estado is not distinct from old.estado then
    return null;
  end if;
  select * into v_t from public.tickets where id = new.ticket_id and ot_id = new.id;
  if v_t.id is null or v_t.estado <> 'convertido_en_ot' then
    return null;
  end if;
  if new.estado in ('validada', 'cancelada') then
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
  end if;
  return null;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.tickets for each row execute function privado.antes_de_guardar();
create trigger validar          before insert or update on public.tickets for each row execute function privado.validar_ticket();
create trigger creado           after insert on public.tickets            for each row execute function privado.ticket_creado();
create trigger auditar after insert or update or delete on public.tickets for each row execute function privado.auditar();
create trigger validar before insert on public.ticket_mensajes for each row execute function privado.validar_mensaje_ticket();
create trigger auditar after insert on public.ticket_mensajes  for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.ticket_mensajes for each row execute function privado.impedir_cambios();
create trigger sigue_al_ticket after update of estado on public.ordenes_trabajo for each row execute function privado.ot_a_ticket();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.tickets         enable row level security;
alter table public.ticket_mensajes enable row level security;

create policy tickets_ver on public.tickets for select to authenticated
  using (privado.tiene_permiso('tickets.ver', empresa_id, local_id, creado_por));
create policy tickets_crear on public.tickets for insert to authenticated
  with check (privado.tiene_permiso('tickets.crear', empresa_id, local_id));
create policy tickets_editar on public.tickets for update to authenticated
  using (privado.tiene_permiso('tickets.gestionar', empresa_id, local_id))
  with check (privado.tiene_permiso('tickets.gestionar', empresa_id, local_id));

create policy ticket_mensajes_ver on public.ticket_mensajes for select to authenticated
  using (privado.puede_ver_ticket(ticket_id));
create policy ticket_mensajes_crear on public.ticket_mensajes for insert to authenticated
  with check (privado.puede_ver_ticket(ticket_id));

revoke all on public.tickets, public.ticket_mensajes from anon;
revoke insert, update, delete, truncate on public.tickets from authenticated;
grant insert (empresa_id, local_id, equipo_id, area_gestion_id, titulo, descripcion, urgencia) on public.tickets to authenticated;
-- Administración clasifica: especialidad, urgencia y textos.
grant update (area_gestion_id, urgencia, titulo, descripcion, version) on public.tickets to authenticated;
revoke insert, update, delete, truncate on public.ticket_mensajes from authenticated;
grant insert (empresa_id, ticket_id, texto) on public.ticket_mensajes to authenticated;

revoke all on function public.cambiar_estado_ticket(uuid, public.estado_ticket, text, integer, uuid) from public, anon;
revoke all on function public.convertir_ticket_en_ot(uuid, integer, text, public.prioridad_ot) from public, anon;
grant execute on function public.cambiar_estado_ticket(uuid, public.estado_ticket, text, integer, uuid) to authenticated;
grant execute on function public.convertir_ticket_en_ot(uuid, integer, text, public.prioridad_ot) to authenticated;
revoke all on function privado.puede_ver_ticket(uuid) from public, anon;
grant execute on function privado.puede_ver_ticket(uuid) to authenticated;
revoke all on function privado.mensaje_sistema_ticket(uuid, uuid, text) from public, anon, authenticated;
