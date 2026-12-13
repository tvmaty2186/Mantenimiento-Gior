-- Avisos diarios de atrasos (ADR 074): OT que vencieron ayer sin terminar y ropa o EPP que hay que reponer hoy.
-- Corre todos los días a las 8:33 de Argentina con pg_cron. Cada aviso sale una sola vez porque se basa en el día:
-- la OT vence un día y el EPP se repone un día.

create or replace function privado.avisar_atrasos(p_dia date default privado.hoy_ar())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  o       record;
  e       record;
  v_n     integer := 0;
  v_cod   text;
begin
  -- OT que vencieron ayer y siguen abiertas: a sus técnicos y a quien asigna en ese local.
  for o in
    select t.id, t.empresa_id, t.local_id, t.numero, t.titulo, l.nombre as local
    from public.ordenes_trabajo t
    join public.locales l on l.id = t.local_id
    where t.vence_en is not null
      and (t.vence_en at time zone 'America/Argentina/Buenos_Aires')::date = p_dia - 1
      and t.estado in ('nueva', 'asignada', 'en_curso', 'pausada', 'devuelta')
  loop
    v_cod := 'OT-' || lpad(o.numero::text, 6, '0');
    perform privado.notificar(o.empresa_id, ot.usuario_id, 'ot.vencida', 'Vencida: ' || v_cod || ' · ' || o.titulo,
      'Venció ayer en ' || o.local || '. Terminala o avisá qué falta.', '/admin/ordenes/' || o.id, 'ordenes_trabajo', o.id)
    from public.ot_tecnicos ot where ot.ot_id = o.id;
    perform privado.avisar_con_permiso('ordenes.asignar', o.empresa_id, o.local_id, 'ot.vencida_gestion',
      'Vencida: ' || v_cod || ' · ' || o.titulo, 'Venció ayer en ' || o.local || ' y sigue abierta.',
      '/admin/ordenes/' || o.id, 'ordenes_trabajo', o.id);
    v_n := v_n + 1;
  end loop;

  -- Ropa y EPP que se reponen hoy: al técnico y al pañol.
  for e in
    select v.*, emp.id as empresa
    from public.empresas emp
    cross join lateral privado.epp_vigente(emp.id, null) v
    where v.reponer_el = p_dia
  loop
    perform privado.notificar(e.empresa, e.tecnico_id, 'epp.reponer', 'Reponé: ' || e.descripcion,
      'Hoy se cumple el plazo de lo que te entregaron. Pedí el cambio en el pañol.', '/admin/herramientas/a-cargo',
      'usuarios', e.tecnico_id);
    perform privado.avisar_con_permiso('entregas.registrar', e.empresa, null, 'epp.reponer_panol',
      'Reponer a ' || coalesce(nullif(e.tecnico_nombre, ''), 'un técnico') || ': ' || e.descripcion,
      'Hoy se cumple el plazo de reposición.', '/admin/herramientas/a-cargo', 'usuarios', e.tecnico_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke all on function privado.avisar_atrasos(date) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-atrasos', '33 11 * * *', 'select privado.avisar_atrasos()');
  end if;
end;
$$;
