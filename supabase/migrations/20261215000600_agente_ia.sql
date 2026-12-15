-- =====================================================================================
-- Agente de IA: propuestas para tickets (ADR 099, RF-IA-02..04, Fase 8).
-- · Un coordinador pide una sugerencia; la IA propone especialidad, urgencia, tipo de atención,
--   un técnico y un borrador de respuesta al local, con su justificación.
-- · Nada se aplica solo: la propuesta queda pendiente hasta que una persona la aplica o la descarta.
-- · El alta de la propuesta queda en auditoría con actor_tipo = 'agente_ia' (RF-IA-04).
-- =====================================================================================

create table public.propuestas_ia (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  ticket_id       uuid not null references public.tickets (id),
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'aplicada', 'descartada')),
  area_gestion_id uuid references public.areas_gestion (id),
  urgencia        public.prioridad_ot,
  atencion        public.tipo_atencion,
  tecnico_id      uuid,
  borrador        text check (borrador is null or length(borrador) <= 2000),
  justificacion   text not null check (length(trim(justificacion)) between 1 and 1000),
  modelo          text not null check (length(modelo) between 1 and 80),
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  resuelto_en     timestamptz,
  resuelto_por    uuid
);
create index propuestas_ia_ticket_idx on public.propuestas_ia (ticket_id, creado_en desc);

alter table public.propuestas_ia enable row level security;
create policy propuestas_ia_ver on public.propuestas_ia for select to authenticated
  using (exists (
    select 1 from public.tickets t
    where t.id = ticket_id and privado.tiene_permiso('tickets.gestionar', t.empresa_id, t.local_id)));
revoke all on public.propuestas_ia from anon;
revoke insert, update, delete, truncate on public.propuestas_ia from authenticated;

create trigger auditar after insert or update on public.propuestas_ia for each row execute function privado.auditar();

-- Guarda la propuesta que armó la IA. Descarta las pendientes anteriores del mismo ticket.
create or replace function public.registrar_propuesta_ia(
  p_ticket uuid, p_area uuid, p_urgencia public.prioridad_ot, p_atencion public.tipo_atencion,
  p_tecnico uuid, p_borrador text, p_justificacion text, p_modelo text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t public.tickets;
  v_id uuid;
begin
  select * into v_t from public.tickets where id = p_ticket;
  if v_t.id is null or not privado.tiene_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id) then
    raise exception 'No tenés permiso para hacer esto.' using errcode = '42501';
  end if;
  if v_t.estado not in ('abierto', 'en_revision') then
    raise exception 'Solo se piden sugerencias para tickets abiertos o en revisión.' using errcode = '22023';
  end if;
  if p_area is not null and not exists (select 1 from public.areas_gestion a where a.id = p_area and a.empresa_id = v_t.empresa_id) then
    p_area := null;
  end if;
  if p_tecnico is not null and not exists (
    select 1 from public.membresias m where m.usuario_id = p_tecnico and m.empresa_id = v_t.empresa_id and m.activo) then
    p_tecnico := null;
  end if;

  update public.propuestas_ia set estado = 'descartada', resuelto_en = now(), resuelto_por = auth.uid()
   where ticket_id = p_ticket and estado = 'pendiente';

  perform set_config('app.actor_tipo', 'agente_ia', true);
  insert into public.propuestas_ia (empresa_id, ticket_id, area_gestion_id, urgencia, atencion, tecnico_id, borrador,
                                    justificacion, modelo, creado_por)
  values (v_t.empresa_id, p_ticket, p_area, p_urgencia, p_atencion, p_tecnico,
          nullif(left(trim(coalesce(p_borrador, '')), 2000), ''), left(trim(p_justificacion), 1000), left(p_modelo, 80), auth.uid())
  returning id into v_id;
  perform set_config('app.actor_tipo', '', true);
  return v_id;
end;
$$;

-- Una persona la aplica (los cambios al ticket los hace aparte, con su propio permiso) o la descarta.
create or replace function public.resolver_propuesta_ia(p_propuesta uuid, p_aplicada boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_p public.propuestas_ia;
  v_t public.tickets;
begin
  select * into v_p from public.propuestas_ia where id = p_propuesta;
  select * into v_t from public.tickets where id = v_p.ticket_id;
  if v_p.id is null or not privado.tiene_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id) then
    raise exception 'No tenés permiso para hacer esto.' using errcode = '42501';
  end if;
  if v_p.estado <> 'pendiente' then
    raise exception 'Esta sugerencia ya se resolvió.' using errcode = '22023';
  end if;
  update public.propuestas_ia
     set estado = case when p_aplicada then 'aplicada' else 'descartada' end, resuelto_en = now(), resuelto_por = auth.uid()
   where id = p_propuesta;
end;
$$;

revoke all on function public.registrar_propuesta_ia(uuid, uuid, public.prioridad_ot, public.tipo_atencion, uuid, text, text, text) from public, anon;
revoke all on function public.resolver_propuesta_ia(uuid, boolean) from public, anon;
grant execute on function public.registrar_propuesta_ia(uuid, uuid, public.prioridad_ot, public.tipo_atencion, uuid, text, text, text) to authenticated;
grant execute on function public.resolver_propuesta_ia(uuid, boolean) to authenticated;
grant select on public.propuestas_ia to authenticated;
