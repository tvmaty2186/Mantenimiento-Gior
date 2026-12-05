-- =====================================================================================
-- Fase 4 – Planes de mantenimiento preventivo (doc 05 §5, doc 08 Fase 4, ADR 020).
-- · planes_mantenimiento: qué hacer (título, local, equipo, especialidad, formulario, prioridad) y cada
--   cuánto (frecuencia × cada, desde fecha_inicio, a una hora). La próxima fecha se CALCULA desde el
--   inicio y la cantidad ya generada (sin corrimientos: el 31 de cada mes cae el último día del mes).
-- · Cada día se generan las OT preventivas que caen dentro de la anticipación del plan
--   (privado.generar_ot_preventivas, con pg_cron si está disponible; también a mano desde el panel).
-- · ordenes_trabajo.plan_id: la OT sabe de qué plan salió; una sola OT por plan y fecha.
-- =====================================================================================

create type public.frecuencia_plan as enum ('diaria', 'semanal', 'mensual', 'trimestral', 'semestral', 'anual');

create table public.planes_mantenimiento (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id),
  titulo            text not null check (length(trim(titulo)) between 1 and 120),
  descripcion       text check (descripcion is null or length(descripcion) <= 4000),
  local_id          uuid not null references public.locales (id),
  equipo_id         uuid references public.equipos (id),
  area_gestion_id   uuid references public.areas_gestion (id),
  formulario_id     uuid references public.formularios (id),
  prioridad         public.prioridad_ot not null default 'media',
  frecuencia        public.frecuencia_plan not null,
  cada              integer not null default 1 check (cada between 1 and 52),
  fecha_inicio      date not null,
  hora              time not null default '09:00',
  anticipacion_dias integer not null default 7 check (anticipacion_dias between 0 and 60),
  tolerancia_dias   integer not null default 3 check (tolerancia_dias between 0 and 60),
  activo            boolean not null default true,
  generadas         integer not null default 0 check (generadas >= 0),
  proxima_fecha     date not null,
  version           integer not null default 1,
  creado_en         timestamptz not null default now(),
  creado_por        uuid,
  actualizado_en    timestamptz not null default now(),
  actualizado_por   uuid
);
create index planes_empresa_idx on public.planes_mantenimiento (empresa_id, activo, proxima_fecha);

alter table public.ordenes_trabajo add column plan_id uuid references public.planes_mantenimiento (id);
create unique index ordenes_plan_fecha_un on public.ordenes_trabajo (plan_id, programada_para) where plan_id is not null;

-- -------------------------------------------------------------------------------------
-- Fechas
-- -------------------------------------------------------------------------------------

-- Fecha de la ocurrencia n (0 = la primera) de un plan.
create or replace function privado.fecha_plan(p_inicio date, p_frecuencia public.frecuencia_plan, p_cada integer, p_n integer)
returns date
language sql immutable
set search_path = ''
as $$
  select (p_inicio + case p_frecuencia
      when 'diaria'     then make_interval(days => p_cada * p_n)
      when 'semanal'    then make_interval(days => 7 * p_cada * p_n)
      when 'mensual'    then make_interval(months => p_cada * p_n)
      when 'trimestral' then make_interval(months => 3 * p_cada * p_n)
      when 'semestral'  then make_interval(months => 6 * p_cada * p_n)
      when 'anual'      then make_interval(years => p_cada * p_n)
    end)::date;
$$;

-- Hoy en Argentina.
create or replace function privado.hoy_ar()
returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- -------------------------------------------------------------------------------------
-- Reglas del plan
-- -------------------------------------------------------------------------------------

create or replace function privado.validar_plan()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.generadas := 0;
  else
    if new.empresa_id is distinct from old.empresa_id then
      raise exception 'La empresa de un plan no se puede cambiar.' using errcode = '42501';
    end if;
    -- Lo que ya se generó solo lo cambia la generación.
    if new.generadas is distinct from old.generadas and coalesce(current_setting('app.generar_plan', true), '') <> 'si' then
      raise exception 'La cantidad de OT generadas la lleva el sistema.' using errcode = '42501';
    end if;
    -- Si cambia la regla (inicio o frecuencia), se vuelve a contar desde la próxima fecha futura.
    if (new.fecha_inicio, new.frecuencia, new.cada) is distinct from (old.fecha_inicio, old.frecuencia, old.cada)
       and coalesce(current_setting('app.generar_plan', true), '') <> 'si' then
      new.generadas := 0;
    end if;
  end if;
  if not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del plan.' using errcode = '23514';
  end if;
  if new.equipo_id is not null and not exists (
       select 1 from public.equipos e where e.id = new.equipo_id and e.local_id = new.local_id and e.empresa_id = new.empresa_id) then
    raise exception 'El equipo no está en el local del plan.' using errcode = '23514';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'La especialidad no pertenece a la empresa del plan.' using errcode = '23514';
  end if;
  if new.formulario_id is not null and not exists (
       select 1 from public.formularios f where f.id = new.formulario_id and f.empresa_id = new.empresa_id and f.estado = 'publicado') then
    raise exception 'El formulario tiene que ser uno publicado de la empresa.' using errcode = '23514';
  end if;
  new.proxima_fecha := privado.fecha_plan(new.fecha_inicio, new.frecuencia, new.cada, new.generadas);
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Generación de OT
-- -------------------------------------------------------------------------------------

-- Genera las OT de un plan que caen dentro de su anticipación. Devuelve cuántas creó.
-- Si al editar el plan la próxima fecha quedó en el pasado, saltea las ocurrencias vencidas
-- (no se crean OT viejas de golpe): arranca desde hoy.
create or replace function privado.generar_ot_plan(p_plan uuid)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_p      public.planes_mantenimiento;
  v_hoy    date := privado.hoy_ar();
  v_n      integer;
  v_fecha  date;
  v_ot     uuid;
  v_prog   timestamptz;
  v_creadas integer := 0;
begin
  select * into v_p from public.planes_mantenimiento where id = p_plan for update;
  if v_p.id is null or not v_p.activo then
    return 0;
  end if;
  v_n := v_p.generadas;
  -- Saltear ocurrencias que ya pasaron (máximo 5000 vueltas por seguridad).
  while privado.fecha_plan(v_p.fecha_inicio, v_p.frecuencia, v_p.cada, v_n) < v_hoy and v_n < v_p.generadas + 5000 loop
    v_n := v_n + 1;
  end loop;
  loop
    v_fecha := privado.fecha_plan(v_p.fecha_inicio, v_p.frecuencia, v_p.cada, v_n);
    exit when v_fecha > v_hoy + v_p.anticipacion_dias or v_creadas >= 60;
    v_prog := (v_fecha + v_p.hora) at time zone 'America/Argentina/Buenos_Aires';
    if not exists (select 1 from public.ordenes_trabajo o where o.plan_id = v_p.id and o.programada_para = v_prog) then
      insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, tipo,
                                          programada_para, vence_en)
      values (v_p.empresa_id, v_p.local_id, v_p.titulo, v_p.descripcion, v_p.prioridad, v_p.area_gestion_id, 'preventiva',
              v_prog, ((v_fecha + v_p.tolerancia_dias + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires') - interval '1 minute')
      returning id into v_ot;
      update public.ordenes_trabajo set origen = 'plan', plan_id = v_p.id, version = 1 where id = v_ot;
      if v_p.equipo_id is not null then
        insert into public.ot_equipos (empresa_id, ot_id, equipo_id) values (v_p.empresa_id, v_ot, v_p.equipo_id);
      end if;
      if v_p.formulario_id is not null and exists (
           select 1 from public.formularios f where f.id = v_p.formulario_id and f.estado = 'publicado') then
        insert into public.ot_formularios (empresa_id, ot_id, formulario_id) values (v_p.empresa_id, v_ot, v_p.formulario_id);
      end if;
      v_creadas := v_creadas + 1;
    end if;
    v_n := v_n + 1;
  end loop;
  if v_n <> v_p.generadas then
    perform set_config('app.generar_plan', 'si', true);
    update public.planes_mantenimiento set generadas = v_n, version = version where id = v_p.id;
    perform set_config('app.generar_plan', '', true);
  end if;
  if v_creadas > 0 then
    perform privado.emitir_evento('plan.ot_generadas', 'planes_mantenimiento', v_p.id, v_p.empresa_id,
      jsonb_build_object('cantidad', v_creadas));
  end if;
  return v_creadas;
end;
$$;

-- Todas las empresas (tarea diaria).
create or replace function privado.generar_ot_preventivas_todas()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in select id from public.planes_mantenimiento where activo order by proxima_fecha loop
    v_total := v_total + privado.generar_ot_plan(v_id);
  end loop;
  return v_total;
end;
$$;

-- Desde el panel: genera ahora las OT de los planes de una empresa (planes.administrar).
create or replace function public.generar_ot_preventivas(p_empresa uuid)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  if not privado.tiene_permiso('planes.administrar', p_empresa) then
    raise exception 'No tenés permiso para generar las órdenes preventivas.' using errcode = '42501';
  end if;
  for v_id in select id from public.planes_mantenimiento where empresa_id = p_empresa and activo order by proxima_fecha loop
    v_total := v_total + privado.generar_ot_plan(v_id);
  end loop;
  return v_total;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers, RLS y permisos
-- -------------------------------------------------------------------------------------

create trigger antes_de_guardar before insert or update on public.planes_mantenimiento
  for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.planes_mantenimiento
  for each row execute function privado.validar_plan();
create trigger auditar after insert or update or delete on public.planes_mantenimiento
  for each row execute function privado.auditar();

alter table public.planes_mantenimiento enable row level security;
create policy planes_ver on public.planes_mantenimiento for select to authenticated
  using (privado.tiene_permiso('planes.ver', empresa_id, local_id) or privado.tiene_permiso('planes.administrar', empresa_id));
create policy planes_crear on public.planes_mantenimiento for insert to authenticated
  with check (privado.tiene_permiso('planes.administrar', empresa_id));
create policy planes_editar on public.planes_mantenimiento for update to authenticated
  using (privado.tiene_permiso('planes.administrar', empresa_id))
  with check (privado.tiene_permiso('planes.administrar', empresa_id));

revoke all on public.planes_mantenimiento from anon, authenticated;
grant select on public.planes_mantenimiento to authenticated;
grant insert (empresa_id, titulo, descripcion, local_id, equipo_id, area_gestion_id, formulario_id, prioridad, frecuencia,
              cada, fecha_inicio, hora, anticipacion_dias, tolerancia_dias, activo)
  on public.planes_mantenimiento to authenticated;
grant update (titulo, descripcion, local_id, equipo_id, area_gestion_id, formulario_id, prioridad, frecuencia,
              cada, fecha_inicio, hora, anticipacion_dias, tolerancia_dias, activo, version)
  on public.planes_mantenimiento to authenticated;

revoke all on function public.generar_ot_preventivas(uuid) from public, anon;
grant execute on function public.generar_ot_preventivas(uuid) to authenticated;
revoke all on function privado.generar_ot_plan(uuid) from public;
revoke all on function privado.generar_ot_preventivas_todas() from public;
revoke all on function privado.validar_plan() from public;

-- Tarea diaria a las 6:05 de Argentina (9:05 UTC) si el proyecto tiene pg_cron (Supabase lo trae).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-ot-preventivas', '5 9 * * *', 'select privado.generar_ot_preventivas_todas()');
  end if;
end;
$$;
