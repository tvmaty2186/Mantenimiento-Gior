-- =====================================================================================
-- ADR 167 – Observaciones en cada renglón de una solicitud (pedido del dueño, 29/12).
-- Con un artículo del catálogo, descripcion es el nombre del artículo; lo que escribe quien pide va en observaciones.
-- p_items suma "observaciones": text|null (opcional: lo que manda la app de antes sigue andando).
-- =====================================================================================
alter table public.solicitud_items add column observaciones text
  check (observaciones is null or length(trim(observaciones)) between 1 and 120);

create or replace function public.crear_solicitud_v2(
  p_empresa uuid, p_tipo uuid, p_para uuid, p_local uuid, p_ot uuid,
  p_urgente boolean, p_motivo text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_para  uuid := coalesce(p_para, auth.uid());
  v_item  jsonb;
  v_orden smallint := 0;
  t       public.tipos_solicitud;
  s       public.solicitudes;
  d       record;
begin
  if not privado.tiene_permiso('solicitudes.crear', p_empresa, p_local, v_para) then
    raise exception 'No tenés permiso para pedir esto.' using errcode = '42501';
  end if;
  select * into t from public.tipos_solicitud where id = p_tipo and empresa_id = p_empresa and activo;
  if not found then
    raise exception 'Elegí qué tipo de pedido es.' using errcode = '22023';
  end if;
  if t.requiere_local and p_local is null then
    raise exception 'Este tipo de pedido lleva el local.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.membresias m where m.usuario_id = v_para and m.empresa_id = p_empresa and m.activo) then
    raise exception 'Elegí una persona de la empresa.' using errcode = '22023';
  end if;
  if p_local is not null and not exists (select 1 from public.locales l where l.id = p_local and l.empresa_id = p_empresa) then
    raise exception 'El local no es de la empresa.' using errcode = '22023';
  end if;
  if p_ot is not null and not exists (select 1 from public.ordenes_trabajo o where o.id = p_ot and o.empresa_id = p_empresa) then
    raise exception 'La OT no es de la empresa.' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Cargá entre 1 y 30 renglones.' using errcode = '22023';
  end if;

  insert into public.solicitudes (empresa_id, numero, categoria, tipo_id, solicitante_id, para_usuario_id, local_id, ot_id, urgente, motivo)
  values (p_empresa, privado.siguiente_numero(p_empresa, 'solicitud'), t.categoria, t.id, auth.uid(), v_para, p_local, p_ot,
          coalesce(p_urgente, false), nullif(left(trim(coalesce(p_motivo, '')), 500), ''))
  returning * into s;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if (v_item ->> 'articulo_id') is not null and not exists (
         select 1 from public.articulos a where a.id = (v_item ->> 'articulo_id')::uuid and a.empresa_id = p_empresa and a.activo) then
      raise exception 'Elegí artículos activos de la empresa.' using errcode = '22023';
    end if;
    if (v_item ->> 'articulo_id') is null and nullif(trim(coalesce(v_item ->> 'descripcion', '')), '') is null then
      raise exception 'Cada renglón lleva un artículo o una descripción.' using errcode = '22023';
    end if;
    if (v_item ->> 'cantidad') is null or (v_item ->> 'cantidad')::numeric <= 0 then
      raise exception 'La cantidad tiene que ser mayor que cero.' using errcode = '22023';
    end if;
    insert into public.solicitud_items (empresa_id, solicitud_id, orden, articulo_id, descripcion, unidad, cantidad, talle, observaciones)
    select p_empresa, s.id, v_orden, a.id,
           coalesce(a.nombre, left(trim(v_item ->> 'descripcion'), 120)), coalesce(a.unidad, 'u'),
           round((v_item ->> 'cantidad')::numeric, 2), nullif(left(trim(coalesce(v_item ->> 'talle', '')), 10), ''),
           nullif(trim(left(trim(coalesce(v_item ->> 'observaciones', '')), 120)), '')
    from (select 1) x left join public.articulos a on a.id = (v_item ->> 'articulo_id')::uuid;
    v_orden := v_orden + 1;
  end loop;

  perform privado.historial_solicitud(s, null);
  if t.requiere_aprobacion then
    perform privado.avisos_solicitud(s, null);
  else
    select * into d from privado.destino_solicitud(s.id);
    perform privado.mover_solicitud(s.id, d.estado, d.area_id, 'Este tipo de pedido no necesita aprobación.', s.version);
  end if;
  perform privado.emitir_evento('solicitud.creada', 'solicitudes', s.id, p_empresa,
    jsonb_build_object('categoria', t.categoria, 'tipo_id', t.id));
  return s.id;
end;
$$;

-- Pedidos para entregar: el pañol ve las observaciones al preparar.
create or replace function public.solicitudes_para_entregar(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'creado_en'), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', s.id,
      'numero', s.numero,
      'estado', s.estado,
      'version', s.version,
      'creado_en', s.creado_en,
      'para', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre'),
      'local', l.nombre,
      'puedo_aprobar', s.estado = 'nueva' and public.puedo_aprobar_solicitud(s.id),
      'items', (select jsonb_agg(jsonb_build_object(
                  'id', c.item_id, 'descripcion', c.descripcion, 'unidad', c.unidad, 'talle', c.talle, 'observaciones', i.observaciones,
                  'cantidad', c.cantidad, 'entregada', c.entregada, 'en_camino', c.en_camino, 'falta', c.falta) order by c.orden)
                from privado.cantidades_solicitud(s.id) c
                join public.solicitud_items i on i.id = c.item_id)) as x
    from public.solicitudes s
    left join public.usuarios u on u.id = s.para_usuario_id
    left join public.locales l on l.id = s.local_id
    where s.empresa_id = p_empresa
      and s.estado in ('nueva', 'en_panol', 'para_retirar')
      and s.categoria <> 'herramienta'
      and privado.tiene_permiso('entregas.registrar', p_empresa)
  ) t;
$$;
