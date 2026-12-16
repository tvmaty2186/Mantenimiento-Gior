-- Informe de prueba (16/12): "El plan no deja elegir técnico: las OT salen sin asignar" (ADR 108).
-- El plan guarda un técnico (opcional); cada OT que genera sale asignada a él.

alter table public.planes_mantenimiento
  add column tecnico_id uuid references public.usuarios (id) on delete set null;
grant insert (tecnico_id), update (tecnico_id) on public.planes_mantenimiento to authenticated;

-- El técnico tiene que serlo en la empresa del plan.
create or replace function privado.validar_tecnico_plan()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.tecnico_id is not null
     and (tg_op = 'INSERT' or new.tecnico_id is distinct from old.tecnico_id)
     and not privado.es_tecnico(new.tecnico_id, new.empresa_id) then
    raise exception 'La persona elegida no es técnico de esta empresa.' using errcode = '23514', hint = 'no_es_tecnico';
  end if;
  return new;
end;
$$;
revoke all on function privado.validar_tecnico_plan() from public;

create trigger validar_tecnico_plan before insert or update of tecnico_id on public.planes_mantenimiento
  for each row execute function privado.validar_tecnico_plan();

-- Crea una OT del plan para un día (si no existe ya). Devuelve true si la creó.
-- Igual que antes (ADR 075) y, si el plan tiene técnico activo, la OT sale asignada a él.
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
  if p_plan.tecnico_id is not null and privado.es_tecnico(p_plan.tecnico_id, p_plan.empresa_id) then
    insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
      values (p_plan.empresa_id, v_ot, p_plan.tecnico_id, true);
    perform set_config('app.cambio_estado_ot', 'si', true);
    update public.ordenes_trabajo set estado = 'asignada', version = version where id = v_ot;
    perform set_config('app.cambio_estado_ot', '', true);
    insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo)
      values (p_plan.empresa_id, v_ot, 'nueva', 'asignada');
    perform privado.emitir_evento('ot.tecnicos_asignados', 'ordenes_trabajo', v_ot, p_plan.empresa_id,
      jsonb_build_object('tecnicos', jsonb_build_array(p_plan.tecnico_id)));
  end if;
  return true;
end;
$$;
