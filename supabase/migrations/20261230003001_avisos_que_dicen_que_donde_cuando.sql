-- Avisos que dicen qué, dónde y cuándo, sin códigos al principio (ADR 182).
-- El panel y el portal muestran los avisos en tarjetas, como la app (ADR 161): arriba qué pasó; abajo dónde y cuándo,
-- con el código al final ("· OT-000012"), que la lista separa y muestra chico. Para el local, en sus palabras.
-- Las notificaciones guardadas no se tocan (son inmutables): solo cambian las que se creen de acá en adelante.

-- " · 31/12 a las 10:00" (o " · 31/12" si no tiene hora) para lo programado; nada para lo inmediato.
-- La lista lo cambia por "hoy" o "mañana" al mostrarlo.
create or replace function privado.cuando_aviso(p_atencion public.tipo_atencion, p_programada timestamptz)
returns text
language sql stable
set search_path = ''
as $$
  select case when p_atencion = 'programada' and p_programada is not null
              then ' · ' || to_char(p_programada at time zone 'America/Argentina/Buenos_Aires',
                     case when (p_programada at time zone 'America/Argentina/Buenos_Aires')::time = time '00:00'
                          then 'DD/MM' else 'DD/MM "a las" HH24:MI' end)
              else '' end
$$;

CREATE OR REPLACE FUNCTION privado.avisos_ot_creada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_loc    text;
  v_cod    text := 'OT-' || lpad(new.numero::text, 6, '0');
  v_manual boolean;
  v_u      uuid;
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if new.atencion = 'inmediata' then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.urgencia',
      'Urgencia: ' || new.titulo, coalesce(v_loc, 'Tu local') || ' · ' || v_cod,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  else
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_nueva',
      'Trabajo nuevo: ' || new.titulo, coalesce(v_loc, 'Tu local') || privado.cuando_aviso(new.atencion, new.programada_para) || ' · ' || v_cod,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  end if;
  -- Las inmediatas en despacho manual ya avisan "Urgente para asignar" a todos los que asignan (privado.despachar_ot).
  v_manual := coalesce((select c.modo::text from public.config_despacho c where c.empresa_id = new.empresa_id), 'manual') = 'manual';
  if new.atencion = 'inmediata' and v_manual then
    return null;
  end if;
  for v_u in select privado.usuarios_con_permiso('ordenes.asignar', new.empresa_id, new.local_id) loop
    if v_u is distinct from auth.uid() and privado.asigna_en_su_local(new.empresa_id, new.local_id, v_u) then
      perform privado.notificar(new.empresa_id, v_u, 'ot.para_asignar',
        case new.atencion when 'inmediata' then 'Urgente para asignar: ' else 'Para asignar: ' end || new.titulo,
        coalesce(v_loc, 'Tu local') || '. Si todavía no tiene técnico, asignalo vos. · ' || v_cod, '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
    end if;
  end loop;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.avisos_ot_tecnico()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ot  public.ordenes_trabajo;
  v_loc text;
  v_tec text;
begin
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select nombre into v_loc from public.locales where id = v_ot.local_id;
  select coalesce(nullif(trim(nombre), ''), 'un técnico') into v_tec from public.usuarios where id = new.usuario_id;
  -- Qué: a quién mandamos y para qué. Abajo, dónde y cuándo va (la lista dice "hoy" o "mañana"); el código al final.
  perform privado.avisar_local('ordenes.ver', v_ot.empresa_id, v_ot.local_id, 'local.tecnico',
    'Asignamos a ' || v_tec || ': ' || v_ot.titulo,
    coalesce(v_loc, 'Tu local') || privado.cuando_aviso(v_ot.atencion, v_ot.programada_para)
      || ' · OT-' || lpad(v_ot.numero::text, 6, '0'),
    '/admin/ordenes/' || v_ot.id, 'ordenes_trabajo', v_ot.id);
  return null;
end;
$function$
;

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
      case new.estado when 'en_curso' then 'Empezaron: ' when 'pausada' then 'En pausa: ' else 'Terminaron: ' end || new.titulo,
      coalesce(v_loc, 'Tu local') || ' · ' || v_cod, v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado = 'finalizada' then
    perform privado.avisar_con_permiso('ordenes.validar', new.empresa_id, new.local_id, 'ot.finalizada',
      'Para validar: ' || new.titulo, coalesce(v_loc, 'Sin local') || ' · ' || v_cod, v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado in ('devuelta', 'cancelada') then
    for v_u in select t.usuario_id from public.ot_tecnicos t where t.ot_id = new.id loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(new.empresa_id, v_u, 'ot.' || new.estado::text,
          case new.estado when 'devuelta' then 'Te devolvieron: ' || new.titulo else 'Se canceló: ' || new.titulo end,
          coalesce(v_loc || ' · ', '') || v_cod, v_enl, 'ordenes_trabajo', new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.avisar_atrasos(p_dia date DEFAULT privado.hoy_ar())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    perform privado.notificar(o.empresa_id, ot.usuario_id, 'ot.vencida', 'Venció ayer: ' || o.titulo,
      o.local || '. Terminala o avisá qué falta. · ' || v_cod, '/admin/ordenes/' || o.id, 'ordenes_trabajo', o.id)
    from public.ot_tecnicos ot where ot.ot_id = o.id;
    perform privado.avisar_con_permiso('ordenes.asignar', o.empresa_id, o.local_id, 'ot.vencida_gestion',
      'Vencida: ' || o.titulo, 'Venció ayer en ' || o.local || ' y sigue abierta. · ' || v_cod,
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
$function$
;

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
      case when new.atencion = 'inmediata' then 'Ticket urgente: ' else 'Ticket nuevo: ' end || new.titulo,
      coalesce(v_loc, 'Sin local') || ' · ' || v_cod, v_enl, 'tickets', new.id);
  elsif new.estado is distinct from old.estado and new.creado_por is distinct from auth.uid()
        -- "Con OT" y "OT nueva en tu local" son la misma noticia: si ya le llegó una, no va la otra (ADR 158).
        and not (new.estado = 'convertido_en_ot' and exists (
              select 1 from public.notificaciones n
               where n.entidad_id = new.ot_id and n.usuario_id = new.creado_por and n.tipo in ('local.ot_nueva', 'local.urgencia'))) then
    perform privado.notificar(new.empresa_id, new.creado_por, 'ticket.estado',
      case new.estado
        when 'abierto' then 'Reabierto: ' when 'en_revision' then 'En revisión: ' when 'convertido_en_ot' then 'Armamos el trabajo: '
        when 'resuelto' then 'Resuelto: ' when 'cerrado' then 'Cerrado: ' when 'rechazado' then 'Rechazado: '
        else 'Unido a otro pedido: ' end || new.titulo,
      coalesce(v_loc, 'Sin local') || ' · ' || v_cod, v_enl, 'tickets', new.id);
  end if;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.avisos_ticket_mensaje()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t   public.tickets;
  v_cod text;
  v_ot  uuid;
  v_tec uuid;
begin
  if new.autor_tipo <> 'usuario' then
    return null;
  end if;
  select * into v_t from public.tickets where id = new.ticket_id;
  v_cod := 'TK-' || lpad(v_t.numero::text, 6, '0');
  if new.autor_id is distinct from v_t.creado_por then
    perform privado.notificar(v_t.empresa_id, v_t.creado_por, 'ticket.mensaje', 'Te respondieron: ' || v_t.titulo,
      left(new.texto, 280) || ' · ' || v_cod, '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  else
    perform privado.avisar_con_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id, 'ticket.mensaje',
      'Mensaje nuevo: ' || v_t.titulo, left(new.texto, 280) || ' · ' || v_cod, '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  end if;
  -- ADR 138: los técnicos de la OT que salió del pedido.
  select o.id into v_ot from public.ordenes_trabajo o
   where (o.ticket_id = v_t.id or o.id = v_t.ot_id) and o.estado not in ('validada', 'cancelada')
   order by o.creado_en desc limit 1;
  if v_ot is not null and not exists (select 1 from public.ot_tecnicos x where x.ot_id = v_ot and x.usuario_id = new.autor_id) then
    for v_tec in select x.usuario_id from public.ot_tecnicos x where x.ot_id = v_ot loop
      perform privado.notificar(v_t.empresa_id, v_tec, 'ticket.mensaje', 'El local escribió: ' || v_t.titulo,
        left(new.texto, 280) || ' · ' || v_cod, '/admin/ordenes/' || v_ot, 'ordenes_trabajo', v_ot);
    end loop;
  end if;
  return null;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.insistir_avisos_ot()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r        record;
  v_tokens text[];
  v_n      integer := 0;
  v_quien  text;
  v_cod    text;
begin
  for r in
    select n.*, o.local_id, o.numero, o.titulo as ot_titulo
      from public.notificaciones n
      join public.ordenes_trabajo o on o.id = n.entidad_id and o.empresa_id = n.empresa_id
     where n.tipo in ('ot.asignada', 'ot.asignada_urgente')
       and n.leida_en is null
       and n.creado_en >= now() - interval '30 minutes'
       and o.estado in ('nueva', 'asignada')
       and exists (select 1 from public.ot_tecnicos t where t.ot_id = o.id and t.usuario_id = n.usuario_id)
     order by n.creado_en
     limit 500
     for update of n skip locked
  loop
    -- Volver a sonar cada 2 minutos (con un margen para el reloj de pg_cron), hasta 15 veces.
    if to_regnamespace('net') is not null
       and r.insistencias < 15
       and coalesce(r.ultima_insistencia, r.creado_en) <= now() - interval '110 seconds' then
      v_tokens := privado.tokens_push(r.empresa_id, r.usuario_id);
      if v_tokens is not null then
        perform net.http_post(
          url := 'https://exp.host/--/api/v2/push/send',
          body := privado.mensajes_push(
            (select x from public.notificaciones x where x.id = r.id),
            v_tokens, left('Sin confirmar: ' || r.titulo, 80)),
          headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
          timeout_milliseconds := 10000);
        update public.notificaciones
           set insistencias = insistencias + 1, ultima_insistencia = now()
         where id = r.id;
        v_n := v_n + 1;
      end if;
    end if;

    -- Avisar a quien asigna: a los 5 minutos, o enseguida si el aviso no puede llegar al celular.
    if r.escalada_en is null
       and (r.creado_en <= now() - interval '5 minutes' or r.push_estado in ('sin_dispositivo', 'error')) then
      select nullif(trim(u.nombre || ' ' || u.apellido), '') into v_quien from public.usuarios u where u.id = r.usuario_id;
      v_cod := 'OT-' || lpad(r.numero::text, 6, '0');
      perform privado.avisar_con_permiso('ordenes.asignar', r.empresa_id, r.local_id, 'ot.sin_confirmar',
        coalesce(v_quien, 'El técnico') || ' no confirmó: ' || r.ot_titulo,
        case when r.push_estado in ('sin_dispositivo', 'error')
             then 'No tiene la app con avisos en el celular. Llamalo.'
             else 'No respondió al aviso en 5 minutos. Llamalo.' end || ' · ' || v_cod,
        '/admin/ordenes/' || r.entidad_id, 'ordenes_trabajo', r.entidad_id);
      update public.notificaciones set escalada_en = now() where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$function$
;

CREATE OR REPLACE FUNCTION privado.avisos_solicitud(p_solicitud solicitudes, p_comentario text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cod    text := privado.codigo_solicitud(p_solicitud.numero);
  v_enl    text := '/admin/solicitudes/' || p_solicitud.id;
  v_com    text := nullif(trim(coalesce(p_comentario, '')), '');
  v_que    text;
  v_para   text;
  v_modo   text;
  v_tipo   text;
  v_perm   text;
  v_titulo text;
  v_cuerpo text;
  v_u      uuid;
begin
  select privado.resumen_items(jsonb_agg(jsonb_build_object('cantidad', i.cantidad, 'unidad', i.unidad, 'descripcion', i.descripcion)
           order by i.orden)) into v_que
    from public.solicitud_items i where i.solicitud_id = p_solicitud.id;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Alguien') into v_para
    from public.usuarios where id = p_solicitud.para_usuario_id;

  if p_solicitud.estado = 'nueva' then
    perform privado.avisar_con_permiso('solicitudes.aprobar', p_solicitud.empresa_id, p_solicitud.local_id, 'solicitud.nueva',
      'Para aprobar: ' || v_para || ' necesita ' || coalesce(v_que, 'algo'),
      left(coalesce(nullif(trim(coalesce(p_solicitud.motivo, '')), ''), 'Hay que aprobarlo.'), 280) || ' · ' || v_cod,
      v_enl, 'solicitudes', p_solicitud.id);
  elsif p_solicitud.estado in ('en_panol', 'en_compras') then
    -- A quien lo resuelve: quién necesita qué, sin tener que abrirlo.
    if p_solicitud.estado = 'en_panol' then
      v_tipo := 'solicitud.panol'; v_perm := 'entregas.registrar';
      v_titulo := v_para || ' necesita: ' || coalesce(v_que, v_cod);
    else
      v_tipo := 'solicitud.compras'; v_perm := 'solicitudes.gestionar_area';
      v_titulo := 'Para comprar: ' || coalesce(v_que, v_cod);
    end if;
    if p_solicitud.urgente then
      v_titulo := 'Urgente: ' || v_titulo;
    end if;
    v_cuerpo := left(coalesce(v_com, nullif(trim(coalesce(p_solicitud.motivo, '')), ''), 'Pedido por resolver.'), 260) || ' · ' || v_cod;
    if exists (select 1 from public.area_solicitud_miembros m join public.membresias x
                 on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
               where m.area_id = p_solicitud.area_id) then
      for v_u in select m.usuario_id from public.area_solicitud_miembros m join public.membresias x
                   on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
                 where m.area_id = p_solicitud.area_id loop
        if v_u is distinct from auth.uid() then
          perform privado.notificar(p_solicitud.empresa_id, v_u, v_tipo, v_titulo, v_cuerpo, v_enl, 'solicitudes', p_solicitud.id);
        end if;
      end loop;
    else
      perform privado.avisar_con_permiso(v_perm, p_solicitud.empresa_id, null, v_tipo, v_titulo, v_cuerpo, v_enl, 'solicitudes', p_solicitud.id);
    end if;
  end if;

  if p_solicitud.estado <> 'nueva' then
    select e.modo into v_modo from public.entregas_programadas e where e.id = p_solicitud.entrega_id;
    v_cuerpo := left(coalesce(v_com, v_que, 'Mirá el detalle.'), 280) || ' · ' || v_cod;
    for v_u in select distinct x from unnest(array[p_solicitud.solicitante_id, p_solicitud.para_usuario_id]) x loop
      -- Con todo en camino, a quien lo recibe ya le llegó el aviso de la entrega (para retirar o para firmar); y si se
      -- lo dieron en mano, a quien lo pidió por él le llega uno solo, cuando firma.
      continue when v_u is not distinct from auth.uid()
        or (p_solicitud.estado = 'para_retirar' and (v_u = p_solicitud.para_usuario_id or v_modo = 'en_mano'));
      v_titulo := case when v_u = p_solicitud.para_usuario_id then 'tu pedido' else 'el pedido para ' || v_para end;
      v_titulo := case p_solicitud.estado
        when 'en_panol' then 'Están preparando ' || v_titulo
        when 'en_compras' then 'Hay que comprar ' || v_titulo
        when 'para_retirar' then 'Está listo para retirar ' || v_titulo
        when 'entregada' then 'Entregaron ' || v_titulo
        when 'rechazada' then 'Rechazaron ' || v_titulo
        else 'Se canceló ' || v_titulo
      end;
      perform privado.notificar(p_solicitud.empresa_id, v_u,
        case p_solicitud.estado when 'para_retirar' then 'solicitud.retirar' else 'solicitud.estado' end,
        v_titulo, v_cuerpo, v_enl, 'solicitudes', p_solicitud.id);
    end loop;
  end if;
end;
$function$
;
