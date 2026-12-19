-- ADR 133: una OT sin hora se guarda a las 00:00 de Argentina. El aviso de OT asignada (manual o automática)
-- muestra solo el día ("· 21/12") en vez de "· 21/12 00:00". El resto del aviso no cambia.
create or replace function privado.avisar_tecnico_asignado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot    public.ordenes_trabajo;
  v_loc   text;
  v_cod   text;
  v_local timestamp;
begin
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select nombre into v_loc from public.locales where id = v_ot.local_id;
  v_cod := 'OT-' || lpad(v_ot.numero::text, 6, '0');
  v_local := v_ot.programada_para at time zone 'America/Argentina/Buenos_Aires';
  perform privado.notificar(v_ot.empresa_id, new.usuario_id,
    case when v_ot.atencion = 'inmediata' then 'ot.asignada_urgente' else 'ot.asignada' end,
    case when v_ot.atencion = 'inmediata' then 'Urgente: ' || v_cod || ' en ' || coalesce(v_loc, '')
         else 'Te asignaron la ' || v_cod end,
    v_ot.titulo || ' · ' || coalesce(v_loc, '')
      || case when v_ot.atencion = 'programada' and v_ot.programada_para is not null
              then ' · ' || to_char(v_local, case when v_local::time = time '00:00' then 'DD/MM' else 'DD/MM HH24:MI' end)
              else '' end,
    '/admin/ordenes/' || v_ot.id, 'ordenes_trabajo', v_ot.id);
  return null;
end;
$$;
