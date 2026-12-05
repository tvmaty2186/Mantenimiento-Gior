-- =====================================================================================
-- Solicitudes de ropa, EPP, herramientas, repuestos, insumos y compras (ADR 035).
-- · solicitudes + solicitud_items + solicitud_historial (inmutable).
-- · Circuito: nueva → (aprobar) → en_panol si hay stock de todo, si no en_compras
--   → (compras: llegó) en_panol → (pañol: preparar entrega) para_retirar → (firma) entregada.
--   Rechazada / cancelada cierran. El pañol puede mandar a compras lo que falte.
-- · "Pañol" = quien tiene entregas.registrar; "Compras" = quien tiene solicitudes.gestionar_area.
-- · Preparar la entrega crea una entrega programada (ADR 027); cuando el técnico firma, la solicitud
--   queda entregada; si se cancela la entrega, vuelve al pañol.
-- · Todo cambio de estado pasa por public.cambiar_estado_solicitud / preparar_entrega_solicitud.
-- =====================================================================================

create type public.categoria_solicitud as enum ('ropa', 'epp', 'herramienta', 'repuesto', 'insumo', 'compra');
create type public.estado_solicitud as enum ('nueva', 'en_compras', 'en_panol', 'para_retirar', 'entregada', 'rechazada', 'cancelada');

create table public.solicitudes (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  numero          bigint not null,
  categoria       public.categoria_solicitud not null,
  solicitante_id  uuid not null references public.usuarios (id),
  para_usuario_id uuid not null references public.usuarios (id),
  local_id        uuid references public.locales (id),
  ot_id           uuid references public.ordenes_trabajo (id),
  urgente         boolean not null default false,
  motivo          text check (motivo is null or length(motivo) <= 500),
  estado          public.estado_solicitud not null default 'nueva',
  entrega_id      uuid references public.entregas_programadas (id),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, numero)
);
create index solicitudes_estado_idx on public.solicitudes (empresa_id, estado, creado_en desc);
create index solicitudes_para_idx on public.solicitudes (empresa_id, para_usuario_id);
create index solicitudes_entrega_idx on public.solicitudes (entrega_id) where entrega_id is not null;

create table public.solicitud_items (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  solicitud_id uuid not null references public.solicitudes (id),
  orden        smallint not null default 0,
  articulo_id  uuid references public.articulos (id),
  -- Copia del nombre del artículo (o texto libre): quien pide no ve el catálogo de stock.
  descripcion  text not null check (length(trim(descripcion)) between 1 and 120),
  unidad       text not null default 'u' check (length(trim(unidad)) between 1 and 12),
  cantidad     numeric(12, 2) not null check (cantidad > 0 and cantidad <= 9999999),
  talle        text check (talle is null or length(trim(talle)) between 1 and 10),
  creado_en    timestamptz not null default now(),
  creado_por   uuid default auth.uid()
);
create index solicitud_items_idx on public.solicitud_items (solicitud_id, orden);

create table public.solicitud_historial (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  solicitud_id uuid not null references public.solicitudes (id),
  estado       public.estado_solicitud not null,
  comentario   text check (comentario is null or length(comentario) <= 500),
  usuario_id   uuid references public.usuarios (id),
  creado_en    timestamptz not null default now()
);
create index solicitud_historial_idx on public.solicitud_historial (solicitud_id, creado_en);

create trigger antes_de_guardar before insert or update on public.solicitudes for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.solicitudes for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.solicitud_items for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.solicitud_items for each row execute function privado.impedir_cambios();
create trigger auditar after insert on public.solicitud_historial for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.solicitud_historial for each row execute function privado.impedir_cambios();

-- -------------------------------------------------------------------------------------
-- Quién la ve: con solicitudes.ver (empresa, sus locales o lo propio), quien la pidió y para quien es.
-- -------------------------------------------------------------------------------------
create or replace function privado.puede_ver_solicitud(p_solicitud uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.solicitudes s
    where s.id = p_solicitud
      and (s.solicitante_id = auth.uid() or s.para_usuario_id = auth.uid()
           or privado.tiene_permiso('solicitudes.ver', s.empresa_id, s.local_id, s.para_usuario_id)));
$$;

alter table public.solicitudes enable row level security;
alter table public.solicitud_items enable row level security;
alter table public.solicitud_historial enable row level security;

create policy solicitudes_ver on public.solicitudes for select to authenticated
  using (solicitante_id = auth.uid() or para_usuario_id = auth.uid()
         or privado.tiene_permiso('solicitudes.ver', empresa_id, local_id, para_usuario_id));
create policy solicitud_items_ver on public.solicitud_items for select to authenticated
  using (privado.puede_ver_solicitud(solicitud_id));
create policy solicitud_historial_ver on public.solicitud_historial for select to authenticated
  using (privado.puede_ver_solicitud(solicitud_id));

-- Se escriben solo con las funciones de abajo.
revoke all on public.solicitudes, public.solicitud_items, public.solicitud_historial from anon, authenticated;
grant select on public.solicitudes, public.solicitud_items, public.solicitud_historial to authenticated;

-- -------------------------------------------------------------------------------------
-- Ayudas
-- -------------------------------------------------------------------------------------
create or replace function privado.codigo_solicitud(p_numero bigint)
returns text language sql immutable set search_path = '' as $$ select 'SOL-' || lpad(p_numero::text, 6, '0'); $$;

-- Stock disponible en pañol y depósitos (sin contar las cajas de los técnicos).
create or replace function privado.stock_disponible(p_articulo uuid)
returns numeric
language sql stable security definer
set search_path = ''
as $$
  select coalesce(sum(m.cantidad), 0)
  from public.stock_movimientos m
  join public.depositos d on d.id = m.deposito_id and d.activo and d.tipo <> 'movil_tecnico'
  where m.articulo_id = p_articulo;
$$;

create or replace function privado.historial_solicitud(p_solicitud public.solicitudes, p_comentario text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.solicitud_historial (empresa_id, solicitud_id, estado, comentario, usuario_id)
  values (p_solicitud.empresa_id, p_solicitud.id, p_solicitud.estado,
          nullif(left(trim(coalesce(p_comentario, '')), 500), ''), auth.uid());
$$;

-- Avisa al área que tiene que actuar y a quien la pidió (y a quien la recibe, si es otra persona).
create or replace function privado.avisos_solicitud(p_solicitud public.solicitudes, p_comentario text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_cod  text := privado.codigo_solicitud(p_solicitud.numero);
  v_enl  text := '/admin/solicitudes/' || p_solicitud.id;
  v_txt  text;
  v_u    uuid;
begin
  v_txt := case p_solicitud.estado
    when 'nueva' then 'Nueva solicitud ' || v_cod
    when 'en_panol' then 'Solicitud ' || v_cod || ' en el pañol'
    when 'en_compras' then 'Solicitud ' || v_cod || ' en compras'
    when 'para_retirar' then 'Solicitud ' || v_cod || ': lista para retirar'
    when 'entregada' then 'Solicitud ' || v_cod || ' entregada'
    when 'rechazada' then 'Rechazaron la solicitud ' || v_cod
    when 'cancelada' then 'Se canceló la solicitud ' || v_cod
  end;
  if p_solicitud.estado = 'nueva' then
    perform privado.avisar_con_permiso('solicitudes.aprobar', p_solicitud.empresa_id, p_solicitud.local_id, 'solicitud.nueva',
      v_txt, coalesce(p_solicitud.motivo, 'Hay que aprobarla.'), v_enl, 'solicitudes', p_solicitud.id);
  elsif p_solicitud.estado = 'en_panol' then
    perform privado.avisar_con_permiso('entregas.registrar', p_solicitud.empresa_id, null, 'solicitud.panol',
      v_txt, coalesce(p_comentario, 'Hay que prepararla.'), v_enl, 'solicitudes', p_solicitud.id);
  elsif p_solicitud.estado = 'en_compras' then
    perform privado.avisar_con_permiso('solicitudes.gestionar_area', p_solicitud.empresa_id, null, 'solicitud.compras',
      v_txt, coalesce(p_comentario, 'Falta stock: hay que conseguirlo.'), v_enl, 'solicitudes', p_solicitud.id);
  end if;
  if p_solicitud.estado <> 'nueva' then
    for v_u in select distinct x from unnest(array[p_solicitud.solicitante_id, p_solicitud.para_usuario_id]) x loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(p_solicitud.empresa_id, v_u, 'solicitud.estado', v_txt,
          coalesce(nullif(trim(coalesce(p_comentario, '')), ''), 'Mirá el detalle en la solicitud.'), v_enl, 'solicitudes', p_solicitud.id);
      end if;
    end loop;
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Crear. p_items: [{"articulo_id": uuid|null, "descripcion": text|null, "cantidad": n, "talle": text|null}]
-- -------------------------------------------------------------------------------------
create or replace function public.crear_solicitud(
  p_empresa uuid, p_categoria public.categoria_solicitud, p_para uuid, p_local uuid, p_ot uuid,
  p_urgente boolean, p_motivo text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_para  uuid := coalesce(p_para, auth.uid());
  v_item  jsonb;
  v_orden smallint := 0;
  s       public.solicitudes;
begin
  if not privado.tiene_permiso('solicitudes.crear', p_empresa, p_local, v_para) then
    raise exception 'No tenés permiso para pedir esto.' using errcode = '42501';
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

  insert into public.solicitudes (empresa_id, numero, categoria, solicitante_id, para_usuario_id, local_id, ot_id, urgente, motivo)
  values (p_empresa, privado.siguiente_numero(p_empresa, 'solicitud'), p_categoria, auth.uid(), v_para, p_local, p_ot,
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
    insert into public.solicitud_items (empresa_id, solicitud_id, orden, articulo_id, descripcion, unidad, cantidad, talle)
    select p_empresa, s.id, v_orden, a.id,
           coalesce(a.nombre, left(trim(v_item ->> 'descripcion'), 120)), coalesce(a.unidad, 'u'),
           round((v_item ->> 'cantidad')::numeric, 2), nullif(left(trim(coalesce(v_item ->> 'talle', '')), 10), '')
    from (select 1) x left join public.articulos a on a.id = (v_item ->> 'articulo_id')::uuid;
    v_orden := v_orden + 1;
  end loop;

  perform privado.historial_solicitud(s, null);
  perform privado.avisos_solicitud(s, null);
  perform privado.emitir_evento('solicitud.creada', 'solicitudes', s.id, p_empresa, jsonb_build_object('categoria', p_categoria));
  return s.id;
end;
$$;

-- ¿Hay stock disponible de todos los renglones? (los de texto libre nunca tienen stock)
create or replace function privado.solicitud_con_stock(p_solicitud uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.solicitud_items i
    where i.solicitud_id = p_solicitud
      and (i.articulo_id is null or privado.stock_disponible(i.articulo_id) < i.cantidad));
$$;

/*
 * Acciones: aprobar | rechazar | cancelar | a_compras | a_panol | comentar. Devuelve el estado nuevo.
 * · aprobar (nueva, solicitudes.aprobar): con stock de todo → en_panol; si no → en_compras.
 * · rechazar (con motivo): quien aprueba (nueva), compras (en_compras) o pañol (en_panol).
 * · cancelar: quien la pidió o para quien es, mientras no esté para retirar ni cerrada.
 * · a_compras (en_panol, pañol): falta stock. a_panol (en_compras, compras): ya llegó.
 * · comentar: cualquiera que la ve y participa; no cambia el estado.
 */
create or replace function public.cambiar_estado_solicitud(p_solicitud uuid, p_accion text, p_comentario text, p_version integer)
returns public.estado_solicitud
language plpgsql security definer
set search_path = ''
as $$
declare
  s        public.solicitudes;
  v_nuevo  public.estado_solicitud;
  v_coment text := nullif(trim(coalesce(p_comentario, '')), '');
  v_ok     boolean;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.puede_ver_solicitud(p_solicitud) then
    raise exception 'La solicitud no existe.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;

  v_ok := case p_accion
    when 'aprobar'   then s.estado = 'nueva' and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
    when 'rechazar'  then (s.estado = 'nueva' and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id))
                       or (s.estado = 'en_compras' and privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id))
                       or (s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id))
    when 'cancelar'  then s.estado in ('nueva', 'en_compras', 'en_panol') and auth.uid() in (s.solicitante_id, s.para_usuario_id)
    when 'a_compras' then s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id)
    when 'a_panol'   then s.estado = 'en_compras' and privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id)
    when 'comentar'  then s.estado not in ('entregada', 'rechazada', 'cancelada')
                       and (auth.uid() in (s.solicitante_id, s.para_usuario_id)
                            or privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
                            or privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id)
                            or privado.tiene_permiso('entregas.registrar', s.empresa_id))
    else null
  end;
  if v_ok is null then
    raise exception 'Acción desconocida.' using errcode = '22023';
  elsif not v_ok then
    raise exception 'No podés hacer esto con la solicitud en este momento.' using errcode = '42501';
  end if;
  if p_accion in ('rechazar', 'a_compras', 'comentar') and v_coment is null then
    raise exception 'Escribí un comentario.' using errcode = '22023';
  end if;

  if p_accion = 'comentar' then
    perform privado.historial_solicitud(s, v_coment);
    return s.estado;
  end if;

  v_nuevo := case p_accion
    when 'aprobar'   then case when privado.solicitud_con_stock(s.id) then 'en_panol' else 'en_compras' end
    when 'rechazar'  then 'rechazada'
    when 'cancelar'  then 'cancelada'
    when 'a_compras' then 'en_compras'
    when 'a_panol'   then 'en_panol'
  end::public.estado_solicitud;

  update public.solicitudes set estado = v_nuevo, version = p_version where id = s.id returning * into s;
  perform privado.historial_solicitud(s, v_coment);
  perform privado.avisos_solicitud(s, v_coment);
  return v_nuevo;
end;
$$;

-- El pañol arma la entrega programada (ADR 027) con los renglones de la solicitud.
create or replace function public.preparar_entrega_solicitud(p_solicitud uuid, p_sitio uuid, p_nota text, p_version integer)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  s         public.solicitudes;
  v_items   jsonb;
  v_entrega uuid;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.tiene_permiso('entregas.registrar', s.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if s.estado <> 'en_panol' then
    raise exception 'La solicitud no está en el pañol.' using errcode = '22023';
  end if;
  select jsonb_agg(jsonb_build_object(
           'articulo_id', i.articulo_id,
           'descripcion', i.descripcion || coalesce(' (talle ' || i.talle || ')', ''),
           'categoria', case s.categoria when 'compra' then 'otro' else s.categoria::text end,
           'cantidad', i.cantidad) order by i.orden)
    into v_items
  from public.solicitud_items i
  where i.solicitud_id = s.id;

  v_entrega := public.guardar_entrega_programada(s.empresa_id, null, s.para_usuario_id, p_sitio,
    coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
  update public.solicitudes set estado = 'para_retirar', entrega_id = v_entrega, version = p_version where id = s.id returning * into s;
  perform privado.historial_solicitud(s, p_nota);
  perform privado.avisos_solicitud(s, null);
  return v_entrega;
end;
$$;

-- Cuando el técnico firma la entrega, la solicitud queda entregada; si se cancela, vuelve al pañol.
create or replace function privado.solicitud_sigue_entrega()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.solicitudes;
begin
  if new.estado is not distinct from old.estado or new.estado = 'pendiente' then
    return null;
  end if;
  for s in select * from public.solicitudes where entrega_id = new.id and estado = 'para_retirar' for update loop
    update public.solicitudes
       set estado = case when new.estado = 'entregada' then 'entregada' else 'en_panol' end::public.estado_solicitud,
           entrega_id = case when new.estado = 'entregada' then entrega_id end
     where id = s.id
    returning * into s;
    perform privado.historial_solicitud(s, case when new.estado = 'cancelada' then 'Entrega cancelada: ' || new.motivo_cancelacion end);
    perform privado.avisos_solicitud(s, null);
  end loop;
  return null;
end;
$$;
create trigger solicitudes after update of estado on public.entregas_programadas
  for each row execute function privado.solicitud_sigue_entrega();

-- Catálogo para pedir (quien pide no necesita ver el stock): artículos activos de la empresa.
create or replace function public.catalogo_solicitudes(p_empresa uuid)
returns table (id uuid, codigo text, nombre text, categoria public.categoria_articulo, unidad text)
language sql stable security definer
set search_path = ''
as $$
  select a.id, a.codigo, a.nombre, a.categoria, a.unidad
  from public.articulos a
  where a.empresa_id = p_empresa and a.activo
    and (privado.tiene_permiso('solicitudes.crear', p_empresa, null, auth.uid())
         or privado.tiene_permiso('solicitudes.ver', p_empresa, null, auth.uid()))
  order by a.nombre;
$$;

revoke all on function public.catalogo_solicitudes(uuid) from public, anon;
grant execute on function public.catalogo_solicitudes(uuid) to authenticated;
revoke all on function public.crear_solicitud(uuid, public.categoria_solicitud, uuid, uuid, uuid, boolean, text, jsonb) from public, anon;
revoke all on function public.cambiar_estado_solicitud(uuid, text, text, integer) from public, anon;
revoke all on function public.preparar_entrega_solicitud(uuid, uuid, text, integer) from public, anon;
grant execute on function public.crear_solicitud(uuid, public.categoria_solicitud, uuid, uuid, uuid, boolean, text, jsonb) to authenticated;
grant execute on function public.cambiar_estado_solicitud(uuid, text, text, integer) to authenticated;
grant execute on function public.preparar_entrega_solicitud(uuid, uuid, text, integer) to authenticated;
grant execute on function privado.puede_ver_solicitud(uuid) to authenticated;
revoke all on function privado.historial_solicitud(public.solicitudes, text) from public, anon, authenticated;
revoke all on function privado.avisos_solicitud(public.solicitudes, text) from public, anon, authenticated;
