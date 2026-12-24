-- Arreglos del informe de prueba del 24/12 (ADR 158).

-- 1) Horas de trabajo sin las pausas. Se calcula con el historial de estados, así que vale también para las OT de
-- antes. Devuelve { "<ot>": minutos } de las OT terminadas, creadas en el período, que la persona puede ver.
create function public.trabajo_de_ordenes(p_empresa uuid, p_desde timestamptz, p_hasta timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ots as (
    select o.id
    from public.ordenes_trabajo o
    where o.empresa_id = p_empresa and o.creado_en >= p_desde and o.creado_en < p_hasta
      and o.estado in ('finalizada', 'validada')
      and privado.tiene_permiso('ordenes.ver', o.empresa_id, o.local_id, privado.propietario_ot(o.id))
  ),
  pasos as (
    select h.ot_id, h.estado_nuevo, coalesce(h.hora_dispositivo, h.creado_en) as desde,
           -- Dos pasos del mismo instante (la recorrida nace en curso): primero el alta.
           lead(coalesce(h.hora_dispositivo, h.creado_en)) over (
             partition by h.ot_id order by h.creado_en, h.estado_anterior nulls first) as hasta
    from public.ot_historial h
    join ots on ots.id = h.ot_id
  ),
  sumas as (
    select p.ot_id, round(sum(greatest(extract(epoch from p.hasta - p.desde), 0)) / 60) as minutos
    from pasos p
    where p.estado_nuevo = 'en_curso' and p.hasta is not null
    group by p.ot_id
  )
  select coalesce(jsonb_object_agg(s.ot_id, s.minutos), '{}'::jsonb) from sumas s;
$$;
revoke all on function public.trabajo_de_ordenes(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.trabajo_de_ordenes(uuid, timestamptz, timestamptz) to authenticated;

-- 2) Menos avisos repetidos para el local por una misma reparación.
CREATE OR REPLACE FUNCTION privado.avisos_ot_estado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_loc text;
  v_cod text := 'OT-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/ordenes/' || new.id;
  v_u   uuid;
begin
  if new.estado is not distinct from old.estado then
    return null;
  end if;
  select nombre into v_loc from public.locales where id = new.local_id;
  -- Al local le importa cuándo empezó, si quedó en pausa y cuándo terminó: que siga después de una pausa, o que se
  -- vuelva a terminar después de una devolución, es asunto de la gestión (ADR 158).
  if new.estado = 'pausada'
     or (new.estado = 'en_curso' and old.iniciada_en is null)
     or (new.estado = 'finalizada' and not exists (
           select 1 from public.ot_historial h where h.ot_id = new.id and h.estado_nuevo = 'finalizada')) then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_estado',
      v_cod || ' en ' || coalesce(v_loc, 'tu local') || ': '
        || case new.estado when 'en_curso' then 'empezó' when 'pausada' then 'en pausa' else 'terminada' end,
      new.titulo, v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado = 'finalizada' then
    perform privado.avisar_con_permiso('ordenes.validar', new.empresa_id, new.local_id, 'ot.finalizada',
      'Para validar: ' || v_cod, new.titulo || ' · ' || coalesce(v_loc, ''), v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado in ('devuelta', 'cancelada') then
    for v_u in select t.usuario_id from public.ot_tecnicos t where t.ot_id = new.id loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(new.empresa_id, v_u, 'ot.' || new.estado::text,
          case new.estado when 'devuelta' then 'Te devolvieron la ' || v_cod else 'Se canceló la ' || v_cod end,
          new.titulo || ' · ' || coalesce(v_loc, ''), v_enl, 'ordenes_trabajo', new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION privado.avisos_ticket()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_loc text;
  v_cod text := 'TK-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/tickets/' || new.id;
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if tg_op = 'INSERT' then
    perform privado.avisar_con_permiso('tickets.gestionar', new.empresa_id, new.local_id, 'ticket.nuevo',
      case when new.atencion = 'inmediata' then 'Ticket urgente: ' else 'Ticket nuevo: ' end || v_cod || ' en ' || coalesce(v_loc, ''),
      new.titulo, v_enl, 'tickets', new.id);
  elsif new.estado is distinct from old.estado and new.creado_por is distinct from auth.uid()
        -- "Con OT" y "OT nueva en tu local" son la misma noticia: si ya le llegó una, no va la otra (ADR 158).
        and not (new.estado = 'convertido_en_ot' and exists (
              select 1 from public.notificaciones n
               where n.entidad_id = new.ot_id and n.usuario_id = new.creado_por and n.tipo in ('local.ot_nueva', 'local.urgencia'))) then
    perform privado.notificar(new.empresa_id, new.creado_por, 'ticket.estado',
      'Tu ' || v_cod || ': ' || case new.estado
        when 'abierto' then 'abierto' when 'en_revision' then 'en revisión' when 'convertido_en_ot' then 'con OT'
        when 'resuelto' then 'resuelto' when 'cerrado' then 'cerrado' when 'rechazado' then 'rechazado'
        else 'unido a otro' end,
      new.titulo, v_enl, 'tickets', new.id);
  end if;
  return null;
end;
$function$;
