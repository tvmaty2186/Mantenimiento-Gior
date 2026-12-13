-- =====================================================================================
-- ADR 075 · Planes preventivos: la próxima fecha desde la fecha realizada (RF-PRV-04).
--
-- Un plan con desde_realizada = true no sigue un calendario fijo: tiene una sola OT abierta a la vez y,
-- cuando se finaliza (o se cancela), la siguiente cae "frecuencia × cada" después del día en que se hizo
-- (o del día programado de la cancelada). Así, si el service trimestral se hizo tarde, el próximo no queda
-- pegado al anterior.
-- =====================================================================================

alter table public.planes_mantenimiento add column desde_realizada boolean not null default false;
grant insert (desde_realizada), update (desde_realizada) on public.planes_mantenimiento to authenticated;

-- Próxima fecha de un plan "desde la realizada" (nunca antes de hoy).
create or replace function privado.proxima_realizada(p_plan uuid, p_inicio date, p_frecuencia public.frecuencia_plan, p_cada integer)
returns date
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_hoy     date := privado.hoy_ar();
  v_abierta date;
  v_ultima  record;
  v_base    date;
begin
  select min((o.programada_para at time zone 'America/Argentina/Buenos_Aires')::date) into v_abierta
    from public.ordenes_trabajo o
   where o.plan_id = p_plan and o.estado in ('nueva', 'asignada', 'en_curso', 'pausada', 'devuelta');
  if v_abierta is not null then
    return v_abierta;
  end if;
  select o.estado, o.finalizada_en, o.programada_para into v_ultima
    from public.ordenes_trabajo o
   where o.plan_id = p_plan
   order by o.programada_para desc nulls last, o.creado_en desc
   limit 1;
  if v_ultima.estado is null then
    return greatest(p_inicio, v_hoy);
  end if;
  v_base := (coalesce(case when v_ultima.estado in ('finalizada', 'validada') then v_ultima.finalizada_en end,
                      v_ultima.programada_para) at time zone 'America/Argentina/Buenos_Aires')::date;
  return greatest(privado.fecha_plan(v_base, p_frecuencia, p_cada, 1), v_hoy);
end;
$$;

-- La regla del plan: calcula la próxima fecha según el modo.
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
    -- Si cambia la regla (inicio, frecuencia o modo), se vuelve a contar desde la próxima fecha futura.
    if (new.fecha_inicio, new.frecuencia, new.cada, new.desde_realizada)
         is distinct from (old.fecha_inicio, old.frecuencia, old.cada, old.desde_realizada)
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
  if new.desde_realizada then
    new.proxima_fecha := privado.proxima_realizada(new.id, new.fecha_inicio, new.frecuencia, new.cada);
  else
    new.proxima_fecha := privado.fecha_plan(new.fecha_inicio, new.frecuencia, new.cada, new.generadas);
  end if;
  return new;
end;
$$;

-- Crea una OT del plan para un día (si no existe ya). Devuelve true si la creó.
create or replace function privado.crear_ot_plan(p_plan public.planes_mantenimiento, p_fecha date)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot   uuid;
  v_prog timestamptz := (p_fecha + p_plan.hora) at time zone 'America/Argentina/Buenos_Aires';
begin
  if exists (select 1 from public.ordenes_trabajo o where o.plan_id = p_plan.id and o.programada_para = v_prog) then
    return false;
  end if;
  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, tipo,
                                      programada_para, vence_en)
  values (p_plan.empresa_id, p_plan.local_id, p_plan.titulo, p_plan.descripcion, p_plan.prioridad, p_plan.area_gestion_id, 'preventiva',
          v_prog, ((p_fecha + p_plan.tolerancia_dias + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires') - interval '1 minute')
  returning id into v_ot;
  update public.ordenes_trabajo set origen = 'plan', plan_id = p_plan.id, version = 1 where id = v_ot;
  if p_plan.equipo_id is not null then
    insert into public.ot_equipos (empresa_id, ot_id, equipo_id) values (p_plan.empresa_id, v_ot, p_plan.equipo_id);
  end if;
  if p_plan.formulario_id is not null and exists (
       select 1 from public.formularios f where f.id = p_plan.formulario_id and f.estado = 'publicado') then
    insert into public.ot_formularios (empresa_id, ot_id, formulario_id) values (p_plan.empresa_id, v_ot, p_plan.formulario_id);
  end if;
  return true;
end;
$$;

-- Genera las OT de un plan que caen dentro de su anticipación. Devuelve cuántas creó.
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
  v_creadas integer := 0;
begin
  select * into v_p from public.planes_mantenimiento where id = p_plan for update;
  if v_p.id is null or not v_p.activo then
    return 0;
  end if;
  v_n := v_p.generadas;
  if v_p.desde_realizada then
    -- Una sola OT abierta a la vez: la próxima sale cuando se termina la anterior.
    if not exists (select 1 from public.ordenes_trabajo o
                    where o.plan_id = v_p.id and o.estado in ('nueva', 'asignada', 'en_curso', 'pausada', 'devuelta')) then
      v_fecha := privado.proxima_realizada(v_p.id, v_p.fecha_inicio, v_p.frecuencia, v_p.cada);
      if v_fecha <= v_hoy + v_p.anticipacion_dias and privado.crear_ot_plan(v_p, v_fecha) then
        v_creadas := 1;
        v_n := v_n + 1;
      end if;
    end if;
    -- Siempre refresca la próxima fecha (puede haber cambiado al terminar una OT).
    if v_n <> v_p.generadas or privado.proxima_realizada(v_p.id, v_p.fecha_inicio, v_p.frecuencia, v_p.cada) <> v_p.proxima_fecha then
      perform set_config('app.generar_plan', 'si', true);
      update public.planes_mantenimiento set generadas = v_n, version = version where id = v_p.id;
      perform set_config('app.generar_plan', '', true);
    end if;
  else
    -- Saltear ocurrencias que ya pasaron (máximo 5000 vueltas por seguridad).
    while privado.fecha_plan(v_p.fecha_inicio, v_p.frecuencia, v_p.cada, v_n) < v_hoy and v_n < v_p.generadas + 5000 loop
      v_n := v_n + 1;
    end loop;
    loop
      v_fecha := privado.fecha_plan(v_p.fecha_inicio, v_p.frecuencia, v_p.cada, v_n);
      exit when v_fecha > v_hoy + v_p.anticipacion_dias or v_creadas >= 60;
      if privado.crear_ot_plan(v_p, v_fecha) then
        v_creadas := v_creadas + 1;
      end if;
      v_n := v_n + 1;
    end loop;
    if v_n <> v_p.generadas then
      perform set_config('app.generar_plan', 'si', true);
      update public.planes_mantenimiento set generadas = v_n, version = version where id = v_p.id;
      perform set_config('app.generar_plan', '', true);
    end if;
  end if;
  if v_creadas > 0 then
    perform privado.emitir_evento('plan.ot_generadas', 'planes_mantenimiento', v_p.id, v_p.empresa_id,
      jsonb_build_object('cantidad', v_creadas));
  end if;
  return v_creadas;
end;
$$;

-- Al finalizar o cancelar una OT de un plan "desde la realizada", sale la siguiente (si cae en la anticipación).
create or replace function privado.ot_plan_terminada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado in ('finalizada', 'cancelada')
     and exists (select 1 from public.planes_mantenimiento p where p.id = new.plan_id and p.desde_realizada) then
    perform privado.generar_ot_plan(new.plan_id);
  end if;
  return null;
end;
$$;

create trigger plan_desde_realizada after update of estado on public.ordenes_trabajo
  for each row when (new.plan_id is not null and old.estado is distinct from new.estado)
  execute function privado.ot_plan_terminada();

revoke all on function privado.proxima_realizada(uuid, date, public.frecuencia_plan, integer) from public, anon, authenticated;
revoke all on function privado.crear_ot_plan(public.planes_mantenimiento, date) from public, anon, authenticated;
revoke all on function privado.ot_plan_terminada() from public, anon, authenticated;
revoke all on function privado.generar_ot_plan(uuid) from public, anon, authenticated;
revoke all on function privado.validar_plan() from public, anon, authenticated;
