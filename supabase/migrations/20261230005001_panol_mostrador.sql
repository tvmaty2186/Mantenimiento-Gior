-- ADR 184: el pañol como mostrador.
-- · Entregar varias herramientas de una vez (todas o ninguna) y, si el técnico está ahí, que firme en el mostrador.
--   Si no está, firma después en su app como siempre (ADR 159).
-- · Recibir una devolución con la firma del técnico en el mostrador (opcional; si no, firma en su app – ADR 160).
-- · Deshacer una devolución mal registrada (dentro de las 24 h, mientras el técnico no la firmó y nada pasó después).
-- Los movimientos siguen siendo evidencia inmutable: deshacer NO borra nada, agrega un movimiento "devolucion_anulada".

alter table public.herramienta_movimientos drop constraint herramienta_movimientos_tipo_check;
alter table public.herramienta_movimientos add constraint herramienta_movimientos_tipo_check
  check (tipo in ('entrega', 'recepcion', 'rechazo', 'devolucion', 'firma_devolucion', 'objecion_devolucion',
                  'devolucion_anulada', 'extension', 'estado', 'traslado'));

-- -------------------------------------------------------------------------------------
-- Entregar una: el cuerpo de public.entregar_herramienta(), con la opción de no mandar el aviso
-- "confirmá y firmá" (cuando firma en el mostrador no hace falta).
-- -------------------------------------------------------------------------------------
create function privado.entregar_herramienta_base(
  p_herramienta uuid, p_tecnico uuid, p_modalidad text, p_vence timestamptz, p_motivo text, p_ot uuid, p_local uuid,
  p_avisar boolean)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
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
    raise exception 'La herramienta % no está disponible.', h.codigo using errcode = '22023';
  end if;
  if p_modalidad not in ('asignacion', 'prestamo')
     or (h.modalidad <> 'ambas' and h.modalidad::text <> p_modalidad) then
    raise exception 'La herramienta % no se entrega de esa forma.', h.codigo using errcode = '22023';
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
  if p_avisar then
    perform privado.notificar(h.empresa_id, p_tecnico, 'herramienta.entregada',
      case p_modalidad when 'prestamo' then 'Te prestaron: ' else 'Tenés a cargo: ' end || h.nombre,
      'Confirmá que la recibiste y firmá. ' || case when v_vence is null then 'Queda a tu cargo hasta que la devuelvas.'
           else 'Devolvela antes del ' || to_char(v_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI') || '.' end,
      '/admin/herramientas/' || h.id, 'asignaciones_herramienta', v_id);
  end if;
  perform privado.emitir_evento('herramienta.entregada', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', p_tecnico, 'modalidad', p_modalidad, 'asignacion_id', v_id));
  return v_id;
end;
$$;
revoke all on function privado.entregar_herramienta_base(uuid, uuid, text, timestamptz, text, uuid, uuid, boolean) from public, anon, authenticated;

-- La de siempre (ficha de la herramienta, solicitudes): avisa al técnico para que firme en su app.
create or replace function public.entregar_herramienta(p_herramienta uuid, p_tecnico uuid, p_modalidad text,
  p_vence timestamptz, p_motivo text, p_ot uuid, p_local uuid)
returns uuid
language sql security definer
set search_path = ''
as $$
  select privado.entregar_herramienta_base(p_herramienta, p_tecnico, p_modalidad, p_vence, p_motivo, p_ot, p_local, true);
$$;
revoke all on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid) from public, anon;
grant execute on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid) to authenticated;

-- Nombre de quien firma, como lo muestra el sistema.
create function privado.nombre_de_usuario(p_usuario uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Técnico') from public.usuarios where id = p_usuario;
$$;
revoke all on function privado.nombre_de_usuario(uuid) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Entregar varias en el mostrador. Todas o ninguna: si una no se puede, no se entrega ninguna.
-- p_firma: la firma del técnico dibujada en el mostrador. Vacía: firma después en su app.
-- -------------------------------------------------------------------------------------
create function public.entregar_herramientas(
  p_tecnico uuid, p_herramientas uuid[], p_modalidad text, p_vence timestamptz, p_motivo text, p_firma jsonb default null)
returns uuid[]
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ids    uuid[] := '{}';
  v_id     uuid;
  v_h      uuid;
  v_nombre text;
  v_emp    uuid;
  v_nombres text;
  v_coment text;
  h        public.herramientas;
  a        public.asignaciones_herramienta;
  n        int := coalesce(array_length(p_herramientas, 1), 0);
begin
  if n = 0 then
    raise exception 'Agregá al menos una herramienta.' using errcode = '22023';
  end if;
  if n > 50 then
    raise exception 'Entregá hasta 50 herramientas por vez.' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_herramientas) x) <> n then
    raise exception 'Hay una herramienta repetida en la lista.' using errcode = '22023';
  end if;
  if p_firma is not null and not privado.firma_valida(p_firma) then
    raise exception 'Falta la firma del técnico.' using errcode = '22023';
  end if;

  foreach v_h in array p_herramientas loop
    v_id := privado.entregar_herramienta_base(v_h, p_tecnico, p_modalidad, p_vence, p_motivo, null, null, p_firma is null);
    v_ids := v_ids || v_id;
  end loop;

  if p_firma is not null then
    v_nombre := left(privado.nombre_de_usuario(p_tecnico), 120);
    foreach v_id in array v_ids loop
      select * into a from public.asignaciones_herramienta where id = v_id for update;
      select * into h from public.herramientas where id = a.herramienta_id;
      update public.asignaciones_herramienta set confirmada_en = now(), version = a.version where id = a.id;
      v_coment := left('Firmó en el mostrador.' || coalesce(' ' || a.motivo, ''), 300);
      perform privado.movimiento_herramienta(h, a.id, 'recepcion', a.tecnico_id, v_nombre, p_firma, false, v_coment,
        a.devolucion_prevista_en);
      perform privado.emitir_evento('herramienta.confirmada', 'herramientas', h.id, a.empresa_id,
        jsonb_build_object('tecnico_id', a.tecnico_id, 'asignacion_id', a.id, 'mostrador', true));
      v_emp := a.empresa_id;
    end loop;
    -- Un solo aviso, para que sepa qué firmó.
    select string_agg(h2.nombre, ', ' order by h2.codigo) into v_nombres
      from public.asignaciones_herramienta a2 join public.herramientas h2 on h2.id = a2.herramienta_id
     where a2.id = any (v_ids);
    perform privado.notificar(v_emp, p_tecnico, 'entrega.recibida',
      case when n = 1 then 'Firmaste en el pañol: 1 herramienta' else 'Firmaste en el pañol: ' || n || ' herramientas' end,
      v_nombres, '/admin/herramientas/a-cargo', null, null);
  end if;
  return v_ids;
end;
$$;
revoke all on function public.entregar_herramientas(uuid, uuid[], text, timestamptz, text, jsonb) from public, anon;
grant execute on function public.entregar_herramientas(uuid, uuid[], text, timestamptz, text, jsonb) to authenticated;

-- -------------------------------------------------------------------------------------
-- Devolución con la firma del técnico en el mostrador. Registra la devolución como siempre y,
-- si firmó ahí, la deja firmada (no le llega para firmar en la app).
-- -------------------------------------------------------------------------------------
create function public.devolver_herramienta_firmada(
  p_asignacion uuid, p_estado public.estado_devolucion, p_nota text, p_firma jsonb)
returns public.estado_herramienta
language plpgsql security definer
set search_path = ''
as $$
declare
  a        public.asignaciones_herramienta;
  h        public.herramientas;
  v_estado public.estado_herramienta;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para recibir herramientas.' using errcode = '42501';
  end if;
  if not privado.firma_valida(p_firma) then
    raise exception 'Falta la firma del técnico.' using errcode = '22023';
  end if;
  if a.confirmada_en is null then
    raise exception 'Nunca firmó que la recibió: registrá la devolución sin firma.' using errcode = '22023';
  end if;
  if p_estado = 'no_devuelta' then
    raise exception 'Si no la devolvió, no hay nada para firmar.' using errcode = '22023';
  end if;
  v_estado := public.devolver_herramienta(p_asignacion, p_estado, p_nota);
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  select * into h from public.herramientas where id = a.herramienta_id;
  update public.asignaciones_herramienta set devolucion_firmada_en = now(), version = a.version where id = a.id;
  perform privado.movimiento_herramienta(h, a.id, 'firma_devolucion', a.tecnico_id, left(privado.nombre_de_usuario(a.tecnico_id), 120),
    p_firma, false, left('Firmó en el mostrador. ' || privado.texto_devolucion(a.estado_devolucion, a.nota_devolucion), 300), null);
  -- El aviso "firmá en tu app" que dejó devolver_herramienta() ya no corresponde.
  update public.notificaciones set leida_en = now()
   where usuario_id = a.tecnico_id and tipo = 'herramienta.devuelta' and entidad = 'asignaciones_herramienta'
     and entidad_id = a.id and leida_en is null;
  perform privado.emitir_evento('herramienta.devolucion_firmada', 'herramientas', h.id, a.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'asignacion_id', a.id, 'mostrador', true));
  return v_estado;
end;
$$;
revoke all on function public.devolver_herramienta_firmada(uuid, public.estado_devolucion, text, jsonb) from public, anon;
grant execute on function public.devolver_herramienta_firmada(uuid, public.estado_devolucion, text, jsonb) to authenticated;

-- -------------------------------------------------------------------------------------
-- Deshacer una devolución mal registrada. Vuelve a quedar en manos del técnico como estaba.
-- Solo si: fue en las últimas 24 h, el técnico no la firmó ni la objetó, y no pasó nada después con la herramienta.
-- -------------------------------------------------------------------------------------
create function public.deshacer_devolucion(p_asignacion uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  a       public.asignaciones_herramienta;
  h       public.herramientas;
  v_quedo public.estado_herramienta;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para recibir herramientas.' using errcode = '42501';
  end if;
  if a.devuelta_en is null or a.rechazada_en is not null then
    raise exception 'No hay una devolución para deshacer.' using errcode = '22023';
  end if;
  if a.devolucion_firmada_en is not null or a.devolucion_objetada_en is not null then
    raise exception 'El técnico ya respondió la devolución: no se puede deshacer.' using errcode = '22023';
  end if;
  if a.devuelta_en < now() - interval '24 hours' then
    raise exception 'Pasaron más de 24 horas: no se puede deshacer.' using errcode = '22023';
  end if;
  select * into h from public.herramientas where id = a.herramienta_id for update;
  v_quedo := case a.estado_devolucion when 'ok' then 'disponible' when 'no_devuelta' then 'extraviada'
             else 'en_reparacion' end::public.estado_herramienta;
  -- Nada de otra asignación, ni cambios de estado o de lugar, desde que se devolvió.
  if exists (select 1 from public.herramienta_movimientos m
              where m.herramienta_id = h.id and m.hora_servidor >= a.devuelta_en
                and m.asignacion_id is distinct from a.id)
     or h.estado <> v_quedo then
    raise exception 'La herramienta ya tuvo otro movimiento: no se puede deshacer.' using errcode = '22023';
  end if;

  update public.asignaciones_herramienta
     set devuelta_en = null, recibida_por = null, estado_devolucion = null, nota_devolucion = null, version = a.version
   where id = a.id;
  update public.herramientas set estado = case a.modalidad when 'prestamo' then 'prestada' else 'asignada' end::public.estado_herramienta,
    version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, a.id, 'devolucion_anulada', a.tecnico_id, null, null, false,
    left('Se deshizo: ' || privado.texto_devolucion(a.estado_devolucion, a.nota_devolucion), 300), a.devolucion_prevista_en);
  update public.notificaciones set leida_en = now()
   where usuario_id = a.tecnico_id and tipo = 'herramienta.devuelta' and entidad = 'asignaciones_herramienta'
     and entidad_id = a.id and leida_en is null;
  perform privado.emitir_evento('herramienta.devolucion_anulada', 'herramientas', h.id, a.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'asignacion_id', a.id));
end;
$$;
revoke all on function public.deshacer_devolucion(uuid) from public, anon;
grant execute on function public.deshacer_devolucion(uuid) to authenticated;

-- -------------------------------------------------------------------------------------
-- Stock: un movimiento con varios renglones (un remito de 10 artículos, de una vez). Todo o nada.
-- Cada renglón pasa por public.mover_stock(), con sus permisos y controles; si uno falla, el error dice cuál.
-- p_renglones: [{"articulo_id": "...", "cantidad": 12}, ...]
-- -------------------------------------------------------------------------------------
create function public.mover_stock_varios(
  p_empresa uuid, p_tipo text, p_deposito uuid, p_destino uuid, p_motivo text, p_ot uuid, p_renglones jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  r        jsonb;
  v_art    uuid;
  v_nombre text;
  v_hechos integer := 0;
  v_grupo  uuid;
begin
  if jsonb_typeof(p_renglones) is distinct from 'array' or jsonb_array_length(p_renglones) = 0 then
    raise exception 'Agregá al menos un artículo.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_renglones) > 100 then
    raise exception 'Cargá hasta 100 renglones por vez.' using errcode = '22023';
  end if;
  if (select count(distinct x->>'articulo_id') from jsonb_array_elements(p_renglones) x) <> jsonb_array_length(p_renglones) then
    raise exception 'Hay un artículo repetido: sumá las cantidades en un solo renglón.' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_renglones) loop
    v_art := (r->>'articulo_id')::uuid;
    begin
      v_grupo := public.mover_stock(p_empresa, p_tipo, v_art, p_deposito, (r->>'cantidad')::numeric, p_destino, p_motivo, p_ot);
    exception when others then
      select nombre into v_nombre from public.articulos where id = v_art and empresa_id = p_empresa;
      raise exception '%: %', coalesce(v_nombre, 'Artículo'), sqlerrm using errcode = sqlstate;
    end;
    if v_grupo is not null then
      v_hechos := v_hechos + 1;
    end if;
  end loop;
  return v_hechos;
end;
$$;
revoke all on function public.mover_stock_varios(uuid, text, uuid, uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.mover_stock_varios(uuid, text, uuid, uuid, text, uuid, jsonb) to authenticated;
