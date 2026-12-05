-- =====================================================================================
-- Despacho de órdenes y tickets (ADR 029)
-- · Toda OT nueva (manual, de un plan o de un ticket) entra a la gestión sin técnico.
--   - Modo AUTOMÁTICO: el sistema elige al técnico (especialidad, zona de cobertura, turno/guardia, cercanía, carga).
--   - Modo MANUAL: la asigna quien gestiona (ordenes.asignar).
--   Recién al quedar asignada le llega el aviso al técnico.
-- · Atención: PROGRAMADA (con fecha) o INMEDIATA (asistencia ya). La inmediata solo va a quien está de turno o de
--   guardia, se avisa como urgente y, si nadie la empieza en el tiempo configurado, se avisa a quien gestiona.
-- · En automático, un ticket con especialidad pasa solo a OT (si está activado).
-- =====================================================================================

create type public.tipo_atencion as enum ('programada', 'inmediata');
create type public.modo_despacho as enum ('manual', 'automatico');

alter table public.ordenes_trabajo
  add column atencion public.tipo_atencion not null default 'programada',
  -- Si la asignó el sistema: técnico elegido y por qué (se muestra en la ficha).
  add column asignacion_automatica jsonb;
alter table public.tickets
  add column atencion public.tipo_atencion not null default 'programada';

create index ordenes_inmediatas_idx on public.ordenes_trabajo (empresa_id, creado_en)
  where atencion = 'inmediata' and estado in ('nueva', 'asignada');

-- -------------------------------------------------------------------------------------
-- Configuración por empresa (sin fila = manual).
-- -------------------------------------------------------------------------------------
create table public.config_despacho (
  empresa_id        uuid primary key references public.empresas (id),
  modo              public.modo_despacho not null default 'manual',
  tickets_a_ot      boolean not null default true,
  minutos_respuesta integer not null default 30 check (minutos_respuesta between 5 and 480),
  version           integer not null default 1,
  creado_en         timestamptz not null default now(),
  creado_por        uuid,
  actualizado_en    timestamptz not null default now(),
  actualizado_por   uuid
);
create trigger antes_de_guardar before insert or update on public.config_despacho for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.config_despacho for each row execute function privado.auditar();
alter table public.config_despacho enable row level security;
create policy config_despacho_ver on public.config_despacho for select to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id)
      or privado.tiene_permiso('ordenes.asignar', empresa_id)
      or privado.tiene_permiso('tickets.gestionar', empresa_id));
create policy config_despacho_crear on public.config_despacho for insert to authenticated
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));
create policy config_despacho_editar on public.config_despacho for update to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id))
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));
revoke all on public.config_despacho from anon, authenticated;
grant select on public.config_despacho to authenticated;
grant insert (empresa_id, modo, tickets_a_ot, minutos_respuesta) on public.config_despacho to authenticated;
grant update (modo, tickets_a_ot, minutos_respuesta, version) on public.config_despacho to authenticated;

grant insert (atencion) on public.ordenes_trabajo to authenticated;
grant update (atencion) on public.ordenes_trabajo to authenticated;
grant insert (atencion) on public.tickets to authenticated;
grant update (atencion) on public.tickets to authenticated;

-- -------------------------------------------------------------------------------------
-- Personas con un permiso sobre un local (para avisar a quien gestiona).
-- -------------------------------------------------------------------------------------
create or replace function privado.usuarios_con_permiso(p_permiso text, p_empresa uuid, p_local uuid)
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select distinct m.usuario_id
  from public.membresias m
  join public.usuarios u      on u.id = m.usuario_id and u.activo
  join public.roles r         on r.id = m.rol_id and r.activo
  join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = p_permiso
  where m.empresa_id = p_empresa and m.activo
    and (rp.alcance = 'empresa'
         or (rp.alcance = 'locales_asignados' and exists (
               select 1 from public.membresia_locales ml where ml.membresia_id = m.id and ml.local_id = p_local)));
$$;

create or replace function privado.avisar_gestores(p_ot uuid, p_tipo text, p_titulo text, p_cuerpo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot public.ordenes_trabajo;
  v_u  uuid;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot;
  for v_u in select privado.usuarios_con_permiso('ordenes.asignar', v_ot.empresa_id, v_ot.local_id) loop
    perform privado.notificar(v_ot.empresa_id, v_u, p_tipo, p_titulo, p_cuerpo, '/admin/ordenes/' || p_ot,
                              'ordenes_trabajo', p_ot);
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Candidatos para una OT. Mismas reglas que candidatosDespacho() de packages/shared.
--   apto: tiene la especialidad (si la OT tiene), el local está en su zona de cobertura (sin zona = cubre todo),
--         no está de vacaciones/licencia/franco y, si es inmediata y la empresa carga turnos, está de turno o guardia.
--   orden: puntaje (cobertura +20, guardia activa +30, trabajo +25, guardia pasiva +10, -5 por OT abierta),
--          después distancia de su última posición (12 h) al local y menos carga.
-- -------------------------------------------------------------------------------------
create or replace function privado.candidatos_despacho(
  p_empresa uuid, p_local uuid, p_area uuid, p_atencion public.tipo_atencion, p_momento timestamptz)
returns table (usuario_id uuid, especialidad boolean, cobertura text, turno text, distancia_m double precision,
               carga integer, puntaje integer, apto boolean)
language sql stable security definer
set search_path = ''
as $$
  with tec as (
    select distinct m.usuario_id from public.membresias m
    where m.empresa_id = p_empresa and m.activo and privado.es_tecnico(m.usuario_id, p_empresa)
  ), loc as (
    select l.lat, l.lng from public.locales l where l.id = p_local
  ), usa_turnos as (
    select exists (select 1 from public.turnos t where t.empresa_id = p_empresa
                   and t.fin > p_momento - interval '30 days' and t.inicio < p_momento + interval '30 days') as si
  ), datos as (
    select tec.usuario_id,
      (p_area is null or exists (select 1 from public.tecnico_especialidades te
         where te.empresa_id = p_empresa and te.usuario_id = tec.usuario_id and te.area_gestion_id = p_area)) as especialidad,
      case
        when not exists (select 1 from public.tecnico_locales tl where tl.empresa_id = p_empresa and tl.usuario_id = tec.usuario_id)
          then 'toda'
        when exists (select 1 from public.tecnico_locales tl where tl.empresa_id = p_empresa and tl.usuario_id = tec.usuario_id
                     and tl.local_id = p_local) then 'local'
        else 'fuera' end as cobertura,
      (select t.tipo::text from public.turnos t
        where t.empresa_id = p_empresa and t.usuario_id = tec.usuario_id and p_momento >= t.inicio and p_momento < t.fin
        order by case t.tipo when 'vacaciones' then 1 when 'licencia' then 2 when 'guardia_activa' then 3
                 when 'trabajo' then 4 when 'guardia_pasiva' then 5 else 6 end
        limit 1) as turno,
      (select privado.distancia_m(u.lat, u.lng, loc.lat, loc.lng)
         from public.ubicaciones_tecnico u, loc
        where loc.lat is not null and u.empresa_id = p_empresa and u.usuario_id = tec.usuario_id
          and not u.simulada and u.registrada_en > now() - interval '12 hours'
        order by u.registrada_en desc limit 1) as distancia_m,
      (select count(*)::int from public.ot_tecnicos ot join public.ordenes_trabajo o on o.id = ot.ot_id
        where ot.usuario_id = tec.usuario_id and o.empresa_id = p_empresa
          and o.estado in ('asignada', 'en_curso', 'pausada', 'devuelta')) as carga
    from tec
  )
  select d.usuario_id, d.especialidad, d.cobertura, d.turno, d.distancia_m, d.carga,
    (case d.cobertura when 'local' then 20 else 0 end
     + case d.turno when 'guardia_activa' then 30 when 'trabajo' then 25 when 'guardia_pasiva' then 10 else 0 end
     - 5 * d.carga) as puntaje,
    (d.especialidad and d.cobertura <> 'fuera'
     and coalesce(d.turno, '') not in ('vacaciones', 'licencia', 'franco')
     and (p_atencion = 'programada' or not (select si from usa_turnos)
          or d.turno in ('trabajo', 'guardia_activa', 'guardia_pasiva'))) as apto
  from datos d
  order by 8 desc, 7 desc, d.distancia_m asc nulls last, d.carga asc, d.usuario_id;
$$;

-- Para el panel: candidatos de una OT (quien puede asignar).
create or replace function public.candidatos_ot(p_ot uuid)
returns table (usuario_id uuid, especialidad boolean, cobertura text, turno text, distancia_m double precision,
               carga integer, puntaje integer, apto boolean)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_ot public.ordenes_trabajo;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot;
  if v_ot.id is null or not privado.tiene_permiso('ordenes.asignar', v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para asignar técnicos a esta OT.' using errcode = '42501';
  end if;
  return query select * from privado.candidatos_despacho(v_ot.empresa_id, v_ot.local_id, v_ot.area_gestion_id,
    v_ot.atencion, case when v_ot.atencion = 'inmediata' then now() else coalesce(v_ot.programada_para, now()) end);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Despachar: en automático asigna al mejor candidato; si no hay, o en manual con una inmediata, avisa a la gestión.
-- -------------------------------------------------------------------------------------
create or replace function privado.despachar_ot(p_ot uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot    public.ordenes_trabajo;
  v_modo  public.modo_despacho;
  v_c     record;
  v_cod   text;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or v_ot.estado <> 'nueva' or exists (select 1 from public.ot_tecnicos t where t.ot_id = p_ot) then
    return null;
  end if;
  v_cod := 'OT-' || lpad(v_ot.numero::text, 6, '0');
  select modo into v_modo from public.config_despacho where empresa_id = v_ot.empresa_id;

  if coalesce(v_modo, 'manual') = 'manual' then
    if v_ot.atencion = 'inmediata' then
      perform privado.avisar_gestores(p_ot, 'ot.inmediata', 'Urgente para asignar: ' || v_cod, v_ot.titulo);
    end if;
    return null;
  end if;

  select * into v_c from privado.candidatos_despacho(v_ot.empresa_id, v_ot.local_id, v_ot.area_gestion_id, v_ot.atencion,
    case when v_ot.atencion = 'inmediata' then now() else coalesce(v_ot.programada_para, now()) end) c
  where c.apto limit 1;

  if v_c.usuario_id is null then
    perform privado.avisar_gestores(p_ot, 'ot.sin_tecnico', 'Sin técnico disponible: ' || v_cod,
      v_ot.titulo || '. Asignala a mano.');
    return null;
  end if;

  insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal) values (v_ot.empresa_id, p_ot, v_c.usuario_id, true);
  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo
     set estado = 'asignada',
         asignacion_automatica = jsonb_build_object('usuario_id', v_c.usuario_id, 'especialidad', v_c.especialidad,
           'cobertura', v_c.cobertura, 'turno', v_c.turno, 'distancia_m', round(v_c.distancia_m::numeric),
           'carga', v_c.carga, 'en', now())
   where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo) values (v_ot.empresa_id, p_ot, 'nueva', 'asignada');
  perform privado.emitir_evento('ot.tecnicos_asignados', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('tecnicos', jsonb_build_array(v_c.usuario_id), 'automatico', true));
  return v_c.usuario_id;
end;
$$;

-- Toda OT nueva pasa por el despacho al terminar la transacción (ya con sus equipos y formularios).
create or replace function privado.ot_al_despacho()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.despachar_ot(new.id);
  return null;
end;
$$;
create constraint trigger despachar after insert on public.ordenes_trabajo
  deferrable initially deferred for each row execute function privado.ot_al_despacho();

-- -------------------------------------------------------------------------------------
-- Aviso al técnico: recién cuando queda asignado (manual o automático).
-- -------------------------------------------------------------------------------------
create or replace function privado.avisar_tecnico_asignado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot  public.ordenes_trabajo;
  v_loc text;
  v_cod text;
begin
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select nombre into v_loc from public.locales where id = v_ot.local_id;
  v_cod := 'OT-' || lpad(v_ot.numero::text, 6, '0');
  perform privado.notificar(v_ot.empresa_id, new.usuario_id,
    case when v_ot.atencion = 'inmediata' then 'ot.asignada_urgente' else 'ot.asignada' end,
    case when v_ot.atencion = 'inmediata' then 'Urgente: ' || v_cod || ' en ' || coalesce(v_loc, '')
         else 'Te asignaron la ' || v_cod end,
    v_ot.titulo || ' · ' || coalesce(v_loc, '')
      || case when v_ot.atencion = 'programada' and v_ot.programada_para is not null
              then ' · ' || to_char(v_ot.programada_para at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI')
              else '' end,
    '/admin/ordenes/' || v_ot.id, 'ordenes_trabajo', v_ot.id);
  return null;
end;
$$;
create trigger avisar_tecnico after insert on public.ot_tecnicos for each row execute function privado.avisar_tecnico_asignado();

-- -------------------------------------------------------------------------------------
-- Tickets: copiar la atención a la OT y, en automático, pasar solos a OT si tienen especialidad.
-- -------------------------------------------------------------------------------------
create or replace function privado.ticket_atencion_a_ot()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.ot_id is not null and old.ot_id is null then
    update public.ordenes_trabajo set atencion = new.atencion, version = version
     where id = new.ot_id and estado = 'nueva' and atencion <> new.atencion;
  end if;
  return null;
end;
$$;
create trigger atencion_a_ot after update of ot_id on public.tickets for each row execute function privado.ticket_atencion_a_ot();

create or replace function privado.ticket_al_despacho()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_cfg public.config_despacho;
  v_t   public.tickets;
  v_ot  uuid;
  v_nro bigint;
begin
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
$$;
create constraint trigger despachar after insert on public.tickets
  deferrable initially deferred for each row execute function privado.ticket_al_despacho();

-- -------------------------------------------------------------------------------------
-- Inmediatas sin empezar: si pasan los minutos configurados, se avisa una vez a quien gestiona.
-- -------------------------------------------------------------------------------------
create or replace function privado.revisar_inmediatas()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot record;
  n    integer := 0;
begin
  for v_ot in
    select o.id, o.numero, o.titulo, o.estado from public.ordenes_trabajo o
    left join public.config_despacho c on c.empresa_id = o.empresa_id
    where o.atencion = 'inmediata' and o.estado in ('nueva', 'asignada')
      and o.creado_en < now() - make_interval(mins => coalesce(c.minutos_respuesta, 30))
      and not exists (select 1 from public.notificaciones n2 where n2.entidad_id = o.id and n2.tipo = 'ot.sin_atender')
  loop
    perform privado.avisar_gestores(v_ot.id, 'ot.sin_atender',
      'Sin atender: OT-' || lpad(v_ot.numero::text, 6, '0'),
      v_ot.titulo || case when v_ot.estado = 'nueva' then '. Sigue sin técnico.' else '. El técnico no la empezó.' end);
    n := n + 1;
  end loop;
  return n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-inmediatas', '*/5 * * * *', 'select privado.revisar_inmediatas()');
  end if;
end;
$$;

-- crear_orden_trabajo con la atención (reemplaza a la versión anterior).
drop function public.crear_orden_trabajo(uuid, uuid, text, text, public.prioridad_ot, uuid, timestamptz, timestamptz, uuid[], uuid[]);
create or replace function public.crear_orden_trabajo(
  p_empresa uuid, p_local uuid, p_titulo text, p_descripcion text, p_prioridad public.prioridad_ot,
  p_area uuid, p_programada timestamptz, p_vence timestamptz, p_equipos uuid[], p_formularios uuid[],
  p_atencion public.tipo_atencion default 'programada')
returns uuid
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id,
                                      programada_para, vence_en, atencion)
  values (p_empresa, p_local, p_titulo, p_descripcion, p_prioridad, p_area, p_programada, p_vence, p_atencion)
  returning id into v_id;
  insert into public.ot_equipos (empresa_id, ot_id, equipo_id)
    select p_empresa, v_id, e from unnest(coalesce(p_equipos, '{}')) as e;
  insert into public.ot_formularios (empresa_id, ot_id, formulario_id, formulario_version_id)
    select p_empresa, v_id, f, f from unnest(coalesce(p_formularios, '{}')) as f;
  return v_id;
end;
$$;

revoke all on function public.crear_orden_trabajo(uuid, uuid, text, text, public.prioridad_ot, uuid, timestamptz, timestamptz, uuid[], uuid[], public.tipo_atencion) from public, anon;
grant execute on function public.crear_orden_trabajo(uuid, uuid, text, text, public.prioridad_ot, uuid, timestamptz, timestamptz, uuid[], uuid[], public.tipo_atencion) to authenticated;
revoke all on function public.candidatos_ot(uuid) from public, anon;
grant execute on function public.candidatos_ot(uuid) to authenticated;
revoke all on function privado.usuarios_con_permiso(text, uuid, uuid) from public, anon, authenticated;
revoke all on function privado.avisar_gestores(uuid, text, text, text) from public, anon, authenticated;
revoke all on function privado.candidatos_despacho(uuid, uuid, uuid, public.tipo_atencion, timestamptz) from public, anon, authenticated;
revoke all on function privado.despachar_ot(uuid) from public, anon, authenticated;
revoke all on function privado.revisar_inmediatas() from public, anon, authenticated;
