-- ADR 186: las pantallas piden solo lo que muestran. Estas dos funciones contestan "¿cuándo fue la última?" sin traer
-- la historia. Corren con los permisos de quien pregunta (security invoker): RLS decide qué OT cuentan.
create or replace function public.ultimas_recorridas(p_empresa uuid)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(x.local_id, x.ultima), '{}'::jsonb)
  from (select o.local_id, max(o.creado_en) as ultima
          from public.ordenes_trabajo o
         where o.empresa_id = p_empresa and o.origen = 'recorrida' and o.estado <> 'cancelada'
         group by o.local_id) x;
$$;

create or replace function public.ultimas_terminadas(p_empresa uuid)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(x.usuario_id, x.ultima), '{}'::jsonb)
  from (select t.usuario_id, max(o.finalizada_en) as ultima
          from public.ordenes_trabajo o
          join public.ot_tecnicos t on t.ot_id = o.id
         where o.empresa_id = p_empresa and o.finalizada_en is not null and o.estado <> 'cancelada'
         group by t.usuario_id) x;
$$;

revoke all on function public.ultimas_recorridas(uuid), public.ultimas_terminadas(uuid) from public, anon;
grant execute on function public.ultimas_recorridas(uuid), public.ultimas_terminadas(uuid) to authenticated;

-- Los pedidos de un equipo (ficha del equipo y del ticket) se buscan por equipo.
create index if not exists tickets_equipo_idx on public.tickets (equipo_id) where equipo_id is not null;

-- El registro de las tareas automáticas crecía sin fin (auditoría del 30/12, punto 7). Se guardan 14 días.
create or replace function privado.limpiar_registro_tareas()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare v integer := 0;
begin
  if to_regclass('cron.job_run_details') is not null then
    execute $q$delete from cron.job_run_details where start_time < now() - interval '14 days'$q$;
    get diagnostics v = row_count;
  end if;
  return v;
end;
$$;
revoke all on function privado.limpiar_registro_tareas() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-limpiar-registro', '41 6 * * *', 'select privado.limpiar_registro_tareas()');
  end if;
end;
$$;
