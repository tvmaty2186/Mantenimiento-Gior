-- ADR 159: todo lo que recibe un técnico (EPP, ropa, insumos, herramientas) lo firma él desde su app.
-- En el panel se registra la entrega; la firma ya no se dibuja en la pantalla de quien entrega.

-- 1) Lo que se retira en un pañol: quien entrega toca "Entregar" y queda esperando la firma del técnico.
alter table public.entregas_programadas
  add column dada_en timestamptz,
  add column dada_por uuid references public.usuarios (id),
  add constraint entregas_prog_dada check ((dada_en is null) = (dada_por is null));
comment on column public.entregas_programadas.dada_en is 'Retiro en pañol: cuándo se la dieron al técnico. Falta su firma hasta que la confirme en la app (ADR 159).';

-- Después de darla no se cambia ni la entrega ni sus renglones: el técnico firma lo que se le dio.
create or replace function privado.impedir_editar_en_mano()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (old.modo = 'en_mano' or old.dada_en is not null) and new.estado = old.estado
     and (new.tecnico_id is distinct from old.tecnico_id or new.nota is distinct from old.nota or new.sitio_id is distinct from old.sitio_id
          or (old.dada_en is not null and (new.dada_en is distinct from old.dada_en or new.dada_por is distinct from old.dada_por))) then
    raise exception 'Una entrega que ya se dio no se modifica: cancelala y cargala de nuevo.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create or replace function privado.impedir_cambiar_lo_dado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.entregas_programadas e
             where e.id = old.entrega_id and (e.modo = 'en_mano' or e.dada_en is not null)) then
    raise exception 'Una entrega que ya se dio no se modifica: cancelala y cargala de nuevo.' using errcode = '22023';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end;
$$;
revoke all on function privado.impedir_cambiar_lo_dado() from public, anon, authenticated;
create trigger lo_dado_no_cambia before update or delete on public.entregas_programadas_items
  for each row execute function privado.impedir_cambiar_lo_dado();

drop function public.entregar_programada(uuid, text, jsonb, boolean);

create function public.dar_entrega(p_entrega uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  e       public.entregas_programadas;
  v_quien text;
begin
  select * into e from public.entregas_programadas where id = p_entrega for update;
  if not found or not privado.tiene_permiso('entregas.registrar', e.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if e.estado <> 'pendiente' then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if e.modo <> 'retiro' or e.dada_en is not null then
    raise exception 'Ya se la diste: falta que el técnico la firme en su app.' using errcode = '22023';
  end if;
  update public.entregas_programadas set dada_en = now(), dada_por = auth.uid(), version = e.version where id = e.id;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'El pañol') into v_quien from public.usuarios where id = auth.uid();
  perform privado.notificar(e.empresa_id, e.tecnico_id, 'entrega.para_confirmar',
    v_quien || ' te entregó: ' || privado.resumen_items(privado.items_entrega(e.id)),
    'Confirmá que lo recibiste y firmá.', '/admin/entregas/' || e.id, 'entregas_programadas', e.id);
  perform privado.emitir_evento('entrega.dada', 'entregas_programadas', e.id, e.empresa_id,
    jsonb_build_object('tecnico_id', e.tecnico_id));
end;
$$;
revoke all on function public.dar_entrega(uuid) from public, anon;
grant execute on function public.dar_entrega(uuid) to authenticated;

-- El aviso de que la firmó le llega a quien se la dio.
create or replace function privado.avisos_entrega_recibida()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tec text;
  v_dio uuid := coalesce(new.dada_por, new.creado_por);
begin
  if new.estado = 'entregada' and old.estado <> 'entregada' and v_dio is distinct from auth.uid() then
    select coalesce(nullif(nombre, ''), 'El técnico') into v_tec from public.usuarios where id = new.tecnico_id;
    perform privado.notificar(new.empresa_id, v_dio, 'entrega.recibida',
      v_tec || ' recibió la entrega ' || new.numero, null,
      '/admin/entregas/' || new.id, 'entregas_programadas', new.id);
  end if;
  return null;
end;
$$;

-- El egreso de stock lo registra quien la dio, y ya dada no se avisa más "retirá tu entrega".
CREATE OR REPLACE FUNCTION privado.solicitud_sigue_entrega()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sol    uuid;
  s        public.solicitudes;
  v_cambio boolean;
  v_tec    text;
  v_cod    text := 'ENT-' || lpad(new.numero::text, 6, '0');
begin
  if new.estado is not distinct from old.estado or new.estado = 'pendiente' then
    return null;
  end if;
  for v_sol in select distinct l.solicitud_id from public.solicitud_entregas l where l.entrega_id = new.id loop
    select * into s from public.solicitudes where id = v_sol for update;
    if new.estado = 'entregada' and new.modo = 'retiro' then
      select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'el técnico') into v_tec
        from public.usuarios where id = new.tecnico_id;
      insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, grupo_id, registrado_por)
      select s.empresa_id, i.articulo_id, l.deposito_id, 'egreso', -sum(l.cantidad),
             left(format('Solicitud %s entregada a %s', privado.codigo_solicitud(s.numero), v_tec), 300),
             new.id, coalesce(new.dada_por, auth.uid(), new.creado_por, s.actualizado_por, s.solicitante_id)
      from public.solicitud_entregas l
      join public.solicitud_items i on i.id = l.item_id
      where l.entrega_id = new.id and l.solicitud_id = s.id and l.deposito_id is not null and i.articulo_id is not null
      group by i.articulo_id, l.deposito_id;
    end if;
    v_cambio := privado.recalcular_solicitud(v_sol);
    select * into s from public.solicitudes where id = v_sol;
    if s.estado in ('en_panol', 'para_retirar', 'entregada') then
      perform privado.historial_solicitud(s, case when new.estado = 'cancelada'
                                                  then 'Entrega ' || v_cod || ' cancelada: ' || coalesce(new.motivo_cancelacion, '')
                                                  else 'Entrega ' || v_cod || ' recibida.' end);
      if v_cambio then
        perform privado.avisos_solicitud(s, null);
      end if;
    end if;
  end loop;
  return null;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.registrar_ubicacion(p_empresa uuid, p_lat numeric, p_lng numeric, p_precision numeric DEFAULT NULL::numeric, p_registrada_en timestamp with time zone DEFAULT NULL::timestamp with time zone, p_origen text DEFAULT 'seguimiento'::text, p_simulada boolean DEFAULT false, p_velocidad numeric DEFAULT NULL::numeric, p_bateria smallint DEFAULT NULL::smallint, p_dispositivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_usuario uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_avisos  integer := 0;
  v_nombre  text;
  r         record;
  v_ultima  record;
  v_disp    text := nullif(left(btrim(p_dispositivo), 64), '');
begin
  if v_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = v_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No sos parte de la empresa.' using errcode = '42501';
  end if;
  if p_origen not in ('seguimiento', 'consulta', 'accion') then
    raise exception 'Origen de ubicación desconocido.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'La posición no es válida.' using errcode = '22023';
  end if;
  if v_momento < now() - interval '7 days' then
    raise exception 'La posición es muy vieja.' using errcode = '22023';
  end if;
  if p_origen = 'seguimiento' then
    if not privado.en_horario_seguimiento(p_empresa, v_usuario, v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'fuera_de_horario', 'avisos', 0);
    end if;
    if exists (select 1 from public.ubicaciones_tecnico u
               where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
                 and u.dispositivo is not distinct from v_disp
                 and u.registrada_en > v_momento - interval '20 seconds' and u.registrada_en <= v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'muy_seguido', 'avisos', 0);
    end if;
    -- Mismo lugar (ADR 056): a menos de distancia_minima_m de la última guardada y hace menos de 30 minutos.
    select u.lat, u.lng, u.registrada_en into v_ultima
      from public.ubicaciones_tecnico u
     where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
       and u.dispositivo is not distinct from v_disp
       and u.registrada_en <= v_momento
     order by u.registrada_en desc
     limit 1;
    if v_ultima.registrada_en is not null
       and v_ultima.registrada_en > v_momento - interval '30 minutes'
       and privado.distancia_m(p_lat, p_lng, v_ultima.lat, v_ultima.lng) <
           coalesce((select c.distancia_minima_m from public.config_seguimiento c where c.empresa_id = p_empresa), 50) then
      return jsonb_build_object('guardada', false, 'motivo', 'mismo_lugar', 'avisos', 0);
    end if;
  end if;

  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, velocidad_mps, bateria,
    simulada, origen, registrada_en, sin_conexion, dispositivo)
  values (p_empresa, v_usuario, round(p_lat, 6), round(p_lng, 6), p_precision, p_velocidad, p_bateria,
    coalesce(p_simulada, false), p_origen::public.motivo_posicion, v_momento, v_momento < now() - interval '2 minutes', v_disp);

  if coalesce(p_simulada, false) or p_precision is null or p_precision > 100 or v_momento < now() - interval '15 minutes' then
    return jsonb_build_object('guardada', true, 'avisos', 0);
  end if;

  select nombre into v_nombre from public.usuarios where id = v_usuario;
  for r in
    select e.id, e.numero, e.creado_por, e.version, s.nombre as sitio, privado.items_entrega(e.id) as items
    from public.entregas_programadas e
    join public.sitios s on s.id = e.sitio_id and s.activo
    where e.empresa_id = p_empresa and e.tecnico_id = v_usuario and e.estado = 'pendiente' and e.dada_en is null
      and (e.avisado_cerca_en is null or e.avisado_cerca_en < now() - interval '4 hours')
      and privado.distancia_m(p_lat, p_lng, s.lat, s.lng) <= s.radio_m
    for update of e
  loop
    perform privado.notificar(p_empresa, v_usuario, 'entrega.cerca',
      format('Estás en %s: retirá tu entrega', r.sitio),
      format('Entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
      '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    if r.creado_por is not null and r.creado_por <> v_usuario then
      perform privado.notificar(p_empresa, r.creado_por, 'entrega.cerca',
        format('%s está en %s', v_nombre, r.sitio),
        format('No te olvides de darle la entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
        '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    end if;
    update public.entregas_programadas set avisado_cerca_en = now(), version = r.version where id = r.id;
    v_avisos := v_avisos + 1;
  end loop;
  return jsonb_build_object('guardada', true, 'avisos', v_avisos);
end;
$function$

;

-- En la solicitud se ve si ya se la dieron y solo falta la firma.
drop function public.entregas_de_solicitud(uuid);
create function public.entregas_de_solicitud(p_solicitud uuid)
returns table (entrega_id uuid, numero bigint, modo text, estado text, creado_en timestamptz, item_id uuid, cantidad numeric, espera_firma boolean)
language sql stable security definer
set search_path = ''
as $$
  select e.id, e.numero, e.modo, e.estado::text, e.creado_en, l.item_id, l.cantidad,
         e.estado = 'pendiente' and (e.modo = 'en_mano' or e.dada_en is not null)
  from public.solicitud_entregas l
  join public.entregas_programadas e on e.id = l.entrega_id
  where l.solicitud_id = p_solicitud and privado.puede_ver_solicitud(p_solicitud)
  order by e.creado_en, e.numero;
$$;
revoke all on function public.entregas_de_solicitud(uuid) from public, anon;
grant execute on function public.entregas_de_solicitud(uuid) to authenticated;

-- 2) Herramientas: se prestan o asignan sin firma y el técnico las confirma en la app.
alter table public.asignaciones_herramienta
  add column confirmada_en timestamptz,
  add column rechazada_en timestamptz;
comment on column public.asignaciones_herramienta.confirmada_en is 'Cuándo la firmó el técnico en su app; vacío = falta su firma (ADR 159).';
comment on column public.asignaciones_herramienta.rechazada_en is 'El técnico avisó que no la recibió: la asignación se cierra y la herramienta vuelve a estar disponible (ADR 159).';
-- Las de antes se firmaron al entregarlas.
update public.asignaciones_herramienta set confirmada_en = entregada_en;
alter table public.asignaciones_herramienta
  add constraint asignaciones_herr_rechazada check (rechazada_en is null or (devuelta_en is not null and confirmada_en is null));
create index asignaciones_herr_sin_firma_idx on public.asignaciones_herramienta (tecnico_id)
  where confirmada_en is null and devuelta_en is null;

alter table public.herramienta_movimientos drop constraint herramienta_movimientos_tipo_check;
alter table public.herramienta_movimientos add constraint herramienta_movimientos_tipo_check
  check (tipo in ('entrega', 'recepcion', 'rechazo', 'devolucion', 'extension', 'estado', 'traslado'));

drop function public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, text, jsonb, boolean, integer);
drop function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid, text, jsonb, boolean);

CREATE OR REPLACE FUNCTION public.entregar_herramienta(p_herramienta uuid, p_tecnico uuid, p_modalidad text, p_vence timestamp with time zone, p_motivo text, p_ot uuid, p_local uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h       public.herramientas;
  v_vence timestamptz;
  v_id    uuid;
begin
  select * into h from public.herramientas where id = p_herramienta for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', h.empresa_id) then
    raise exception 'No tenés permiso para entregar herramientas.' using errcode = '42501';
  end if;
  if h.estado <> 'disponible' then
    raise exception 'La herramienta no está disponible.' using errcode = '22023';
  end if;
  if p_modalidad not in ('asignacion', 'prestamo')
     or (h.modalidad <> 'ambas' and h.modalidad::text <> p_modalidad) then
    raise exception 'Esta herramienta no se entrega de esa forma.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.membresias m join public.usuarios u on u.id = m.usuario_id and u.activo
                 where m.usuario_id = p_tecnico and m.empresa_id = h.empresa_id and m.activo) then
    raise exception 'Elegí una persona activa de la empresa.' using errcode = '22023';
  end if;
  if p_local is not null and not exists (select 1 from public.locales l where l.id = p_local and l.empresa_id = h.empresa_id) then
    raise exception 'El local no es de la empresa.' using errcode = '22023';
  end if;
  if p_ot is not null and not exists (select 1 from public.ordenes_trabajo o where o.id = p_ot and o.empresa_id = h.empresa_id) then
    raise exception 'La OT no es de la empresa.' using errcode = '22023';
  end if;
  if p_modalidad = 'prestamo' then
    v_vence := coalesce(p_vence, now() + make_interval(days => h.plazo_dias));
    if v_vence <= now() or v_vence > now() + interval '366 days' then
      raise exception 'La devolución tiene que ser en el próximo año.' using errcode = '22023';
    end if;
  end if;

  insert into public.asignaciones_herramienta (empresa_id, herramienta_id, tecnico_id, modalidad, motivo, ot_id, local_id,
    entregada_por, devolucion_prevista_en)
  values (h.empresa_id, h.id, p_tecnico, p_modalidad, nullif(left(trim(coalesce(p_motivo, '')), 300), ''), p_ot, p_local,
    auth.uid(), v_vence)
  returning id into v_id;

  update public.herramientas set estado = case p_modalidad when 'prestamo' then 'prestada' else 'asignada' end::public.estado_herramienta,
    version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, v_id, 'entrega', p_tecnico, null, null, false, p_motivo, v_vence);
  perform privado.notificar(h.empresa_id, p_tecnico, 'herramienta.entregada',
    case p_modalidad when 'prestamo' then 'Te prestaron: ' else 'Tenés a cargo: ' end || h.nombre,
    'Confirmá que la recibiste y firmá. ' || case when v_vence is null then 'Queda a tu cargo hasta que la devuelvas.'
         else 'Devolvela antes del ' || to_char(v_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI') || '.' end,
    '/admin/herramientas/' || h.id, 'asignaciones_herramienta', v_id);
  perform privado.emitir_evento('herramienta.entregada', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', p_tecnico, 'modalidad', p_modalidad, 'asignacion_id', v_id));
  return v_id;
end;
$function$

;
revoke all on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid) from public, anon;
grant execute on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.entregar_herramienta_solicitud(p_solicitud uuid, p_herramienta uuid, p_modalidad text, p_vence timestamp with time zone, p_version integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s          public.solicitudes;
  h          public.herramientas;
  v_id       uuid;
  v_hechas   integer;
  v_faltan   integer;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.tiene_permiso('entregas.registrar', s.empresa_id)
     or not privado.tiene_permiso('herramientas.administrar', s.empresa_id) then
    raise exception 'No tenés permiso para entregar herramientas.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if s.estado <> 'en_panol' then
    raise exception 'La solicitud no está en el pañol.' using errcode = '22023';
  end if;
  select * into h from public.herramientas where id = p_herramienta and empresa_id = s.empresa_id;
  if not found then
    raise exception 'Elegí una herramienta de la empresa.' using errcode = '22023';
  end if;

  v_id := public.entregar_herramienta(h.id, s.para_usuario_id, p_modalidad, p_vence, privado.codigo_solicitud(s.numero),
    s.ot_id, s.local_id);
  update public.asignaciones_herramienta set solicitud_id = s.id where id = v_id;

  select count(*)::int into v_hechas from public.asignaciones_herramienta where solicitud_id = s.id and rechazada_en is null;
  select greatest(ceil(coalesce(sum(cantidad), 0))::int, 1) - v_hechas into v_faltan
    from public.solicitud_items where solicitud_id = s.id;

  if v_faltan <= 0 then
    perform privado.liberar_reservas(s.id, 'entregada');
    update public.solicitudes set estado = 'entregada', version = p_version where id = s.id returning * into s;
    perform privado.historial_solicitud(s, 'Herramienta entregada: ' || h.nombre || ' (' || h.codigo || ').');
    perform privado.avisos_solicitud(s, null);
  else
    update public.solicitudes set version = p_version where id = s.id returning * into s;
    perform privado.historial_solicitud(s, 'Herramienta entregada: ' || h.nombre || ' (' || h.codigo || '). Falta'
      || case when v_faltan = 1 then ' 1.' else 'n ' || v_faltan || '.' end);
  end if;
  return v_id;
end;
$function$

;
revoke all on function public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, integer) from public, anon;
grant execute on function public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, integer) to authenticated;

CREATE OR REPLACE FUNCTION public.devolver_herramienta(p_asignacion uuid, p_estado estado_devolucion, p_nota text, p_nombre text, p_firma jsonb, p_firma_escrita boolean DEFAULT false)
 RETURNS estado_herramienta
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a      public.asignaciones_herramienta;
  h      public.herramientas;
  v_nota text := nullif(left(trim(coalesce(p_nota, '')), 300), '');
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para recibir herramientas.' using errcode = '42501';
  end if;
  if a.devuelta_en is not null then
    raise exception 'Esa herramienta ya se devolvió.' using errcode = '22023';
  end if;
  if p_estado is null then
    raise exception 'Elegí cómo volvió.' using errcode = '22023';
  end if;
  if p_estado <> 'ok' and v_nota is null then
    raise exception 'Contá qué le pasó.' using errcode = '22023';
  end if;
  -- Si nunca firmó que la recibió, tampoco firma la devolución (ADR 159).
  if p_estado <> 'no_devuelta' and a.confirmada_en is not null then
    perform privado.validar_firma_herramienta(p_nombre, p_firma, p_firma_escrita);
  end if;
  select * into h from public.herramientas where id = a.herramienta_id for update;

  update public.asignaciones_herramienta set devuelta_en = now(), recibida_por = auth.uid(), estado_devolucion = p_estado,
    nota_devolucion = v_nota, version = a.version where id = a.id;
  update public.herramientas set estado = case p_estado when 'ok' then 'disponible' when 'no_devuelta' then 'extraviada'
    else 'en_reparacion' end::public.estado_herramienta, version = h.version where id = h.id returning * into h;
  if p_estado = 'no_devuelta' or a.confirmada_en is null then
    perform privado.movimiento_herramienta(h, a.id, 'devolucion', a.tecnico_id, null, null, false, v_nota, null);
  else
    perform privado.movimiento_herramienta(h, a.id, 'devolucion', a.tecnico_id, trim(p_nombre), p_firma, p_firma_escrita, v_nota, null);
  end if;
  perform privado.emitir_evento('herramienta.devuelta', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'estado', p_estado, 'asignacion_id', a.id));
  return h.estado;
end;
$function$

;

create function privado.confirmar_herramienta(p_asignacion uuid, p_firma jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  a        public.asignaciones_herramienta;
  h        public.herramientas;
  v_nombre text;
  v_id     uuid;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or a.tecnico_id is distinct from auth.uid() or not privado.es_miembro(a.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if a.confirmada_en is not null or a.devuelta_en is not null then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if not privado.firma_valida(p_firma) then
    raise exception 'Falta tu firma.' using errcode = '22023';
  end if;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Técnico') into v_nombre from public.usuarios where id = auth.uid();
  select * into h from public.herramientas where id = a.herramienta_id;
  update public.asignaciones_herramienta set confirmada_en = now(), version = a.version where id = a.id;
  v_id := privado.movimiento_herramienta(h, a.id, 'recepcion', a.tecnico_id, left(v_nombre, 120), p_firma, false, a.motivo, a.devolucion_prevista_en);
  if a.entregada_por is distinct from auth.uid() then
    perform privado.notificar(a.empresa_id, a.entregada_por, 'entrega.recibida', v_nombre || ' recibió: ' || h.nombre,
      'Ya la firmó en su app.', '/admin/herramientas/' || h.id, 'herramientas', h.id);
  end if;
  perform privado.emitir_evento('herramienta.confirmada', 'herramientas', h.id, a.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'asignacion_id', a.id));
  return v_id;
end;
$$;
revoke all on function privado.confirmar_herramienta(uuid, jsonb) from public, anon, authenticated;

create function privado.rechazar_herramienta(p_asignacion uuid, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  a        public.asignaciones_herramienta;
  h        public.herramientas;
  s        public.solicitudes;
  v_motivo text := nullif(left(trim(coalesce(p_motivo, '')), 250), '');
  v_tec    text;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or a.tecnico_id is distinct from auth.uid() or not privado.es_miembro(a.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if a.confirmada_en is not null or a.devuelta_en is not null then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if v_motivo is null then
    raise exception 'Contá qué pasó.' using errcode = '22023';
  end if;
  select * into h from public.herramientas where id = a.herramienta_id for update;
  update public.asignaciones_herramienta
     set rechazada_en = now(), devuelta_en = now(), estado_devolucion = 'ok',
         nota_devolucion = 'El técnico no la recibió: ' || v_motivo, version = a.version
   where id = a.id;
  update public.herramientas set estado = 'disponible', version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, a.id, 'rechazo', a.tecnico_id, null, null, false, v_motivo, null);

  -- Salió de una solicitud: vuelve al pañol para darle otra (o la misma).
  if a.solicitud_id is not null then
    select * into s from public.solicitudes where id = a.solicitud_id for update;
    if s.estado in ('en_panol', 'entregada') then
      if s.estado = 'entregada' then
        update public.solicitudes set estado = 'en_panol', version = s.version where id = s.id returning * into s;
      end if;
      perform privado.historial_solicitud(s, 'Herramienta no recibida: ' || h.nombre || ' (' || h.codigo || '). ' || v_motivo);
    end if;
  end if;

  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'El técnico') into v_tec from public.usuarios where id = a.tecnico_id;
  perform privado.notificar(a.empresa_id, a.entregada_por, 'entrega.rechazada', v_tec || ' no recibió: ' || h.nombre, v_motivo,
    '/admin/herramientas/' || h.id, 'herramientas', h.id);
end;
$$;
revoke all on function privado.rechazar_herramienta(uuid, text) from public, anon, authenticated;

-- 3) Una sola lista y una sola forma de firmar para el técnico, sea lo que sea que le dieron.
create or replace function public.entregas_para_confirmar(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x->>'creado_en' desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'tipo', 'articulos',
      'numero', e.numero,
      'nota', e.nota,
      'creado_en', coalesce(e.dada_en, e.creado_en),
      'devolver_antes', null,
      'entrega', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'El pañol'),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'nombre', coalesce(a.nombre, i.descripcion),
                 'cantidad', i.cantidad,
                 'unidad', coalesce(a.unidad, 'u')) order by i.orden)
        from public.entregas_programadas_items i
        left join public.articulos a on a.id = i.articulo_id
        where i.entrega_id = e.id), '[]'::jsonb)) as x
    from public.entregas_programadas e
    left join public.usuarios u on u.id = coalesce(e.dada_por, e.creado_por)
    where e.empresa_id = p_empresa
      and e.tecnico_id = auth.uid()
      and (e.modo = 'en_mano' or e.dada_en is not null)
      and e.estado = 'pendiente'
      and privado.es_miembro(p_empresa)
    union all
    select jsonb_build_object(
      'id', a.id,
      'tipo', a.modalidad,
      'numero', 0,
      'nota', a.motivo,
      'creado_en', a.entregada_en,
      'devolver_antes', a.devolucion_prevista_en,
      'entrega', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'El pañol'),
      'items', jsonb_build_array(jsonb_build_object('nombre', h.nombre || ' (' || h.codigo || ')', 'cantidad', 1, 'unidad', 'u')))
    from public.asignaciones_herramienta a
    join public.herramientas h on h.id = a.herramienta_id
    left join public.usuarios u on u.id = a.entregada_por
    where a.empresa_id = p_empresa
      and a.tecnico_id = auth.uid()
      and a.confirmada_en is null
      and a.devuelta_en is null
      and privado.es_miembro(p_empresa)
  ) t;
$$;

create or replace function public.confirmar_entrega(p_entrega uuid, p_firma jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  e        public.entregas_programadas;
  v_nombre text;
begin
  select * into e from public.entregas_programadas where id = p_entrega for update;
  if not found then
    return privado.confirmar_herramienta(p_entrega, p_firma);
  end if;
  if e.tecnico_id is distinct from auth.uid() or not privado.es_miembro(e.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if e.estado <> 'pendiente' then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if e.modo <> 'en_mano' and e.dada_en is null then
    raise exception 'Todavía no te la dieron: retirala en el pañol.' using errcode = '22023';
  end if;
  if not privado.firma_valida(p_firma) then
    raise exception 'Falta tu firma.' using errcode = '22023';
  end if;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Técnico') into v_nombre from public.usuarios where id = auth.uid();
  return privado.registrar_recepcion(e, left(v_nombre, 120), p_firma, false, coalesce(e.dada_por, e.creado_por, auth.uid()));
end;
$$;

create or replace function public.rechazar_entrega(p_entrega uuid, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  e        public.entregas_programadas;
  v_motivo text := nullif(left(trim(coalesce(p_motivo, '')), 250), '');
  v_tec    text;
begin
  select * into e from public.entregas_programadas where id = p_entrega for update;
  if not found then
    perform privado.rechazar_herramienta(p_entrega, p_motivo);
    return;
  end if;
  if e.tecnico_id is distinct from auth.uid() or not privado.es_miembro(e.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if e.estado <> 'pendiente' or (e.modo <> 'en_mano' and e.dada_en is null) then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if v_motivo is null then
    raise exception 'Contá qué pasó.' using errcode = '22023';
  end if;
  update public.entregas_programadas
     set estado = 'cancelada', motivo_cancelacion = 'El técnico no la recibió: ' || v_motivo, version = e.version
   where id = e.id;
  perform privado.devolver_stock_entrega(e, format('Entrega %s no recibida', e.numero));
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'El técnico') into v_tec from public.usuarios where id = e.tecnico_id;
  perform privado.notificar(e.empresa_id, coalesce(e.dada_por, e.creado_por), 'entrega.rechazada',
    v_tec || ' no recibió la entrega ' || e.numero, v_motivo,
    '/admin/entregas/' || e.id, 'entregas_programadas', e.id);
end;
$$;
