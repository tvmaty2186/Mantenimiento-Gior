-- =====================================================================================
-- Solicitudes v2 (ADR 096)
-- · areas_solicitud: áreas configurables (Pañol, Suministro, Compras, …). Cada una es de "entrega" (arma la entrega
--   desde el stock) o de "compras" (consigue lo que falta). Con integrantes: los avisos van a ellos; sin integrantes,
--   a quien tiene el permiso (entregas.registrar o solicitudes.gestionar_area), como antes.
-- · tipos_solicitud: tipos configurables con su categoría, si piden aprobación, si piden el local y el área que los
--   recibe. Las solicitudes guardan su tipo y el área donde están.
-- · Reserva de stock (RF-STK-04): al llegar al área de entrega se reserva lo que hay; se libera al entregar, al pasar a
--   compras, al rechazar o cancelar. El disponible para derivar descuenta lo reservado.
-- · Descuento al entregar: al preparar se elige el depósito; para retirar se descuenta cuando el técnico firma; en mano
--   se descuenta al registrarla (como ADR 083) y vuelve si no la recibe.
-- · Fotos y archivos en la solicitud (archivos.entidad = 'solicitud').
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Áreas
-- -------------------------------------------------------------------------------------
create table public.areas_solicitud (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 60),
  funcion         text not null check (funcion in ('entrega', 'compras')),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create unique index areas_solicitud_nombre_uq on public.areas_solicitud (empresa_id, lower(nombre));

create table public.area_solicitud_miembros (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  area_id     uuid not null references public.areas_solicitud (id),
  usuario_id  uuid not null references public.usuarios (id),
  creado_en   timestamptz not null default now(),
  unique (area_id, usuario_id)
);
create index area_solicitud_miembros_usuario_idx on public.area_solicitud_miembros (empresa_id, usuario_id);

-- -------------------------------------------------------------------------------------
-- Tipos
-- -------------------------------------------------------------------------------------
create table public.tipos_solicitud (
  id                  uuid primary key default gen_random_uuid(),
  empresa_id          uuid not null references public.empresas (id),
  nombre              text not null check (length(trim(nombre)) between 1 and 60),
  categoria           public.categoria_solicitud not null,
  requiere_aprobacion boolean not null default true,
  requiere_local      boolean not null default false,
  area_id             uuid not null references public.areas_solicitud (id),
  orden               smallint not null default 0,
  activo              boolean not null default true,
  version             integer not null default 1,
  creado_en           timestamptz not null default now(),
  creado_por          uuid,
  actualizado_en      timestamptz not null default now(),
  actualizado_por     uuid
);
create unique index tipos_solicitud_nombre_uq on public.tipos_solicitud (empresa_id, lower(nombre));

alter table public.solicitudes
  add column tipo_id uuid references public.tipos_solicitud (id),
  add column area_id uuid references public.areas_solicitud (id),
  add column deposito_id uuid references public.depositos (id);
create index solicitudes_area_idx on public.solicitudes (empresa_id, area_id, estado);

-- -------------------------------------------------------------------------------------
-- Reservas de stock
-- -------------------------------------------------------------------------------------
create table public.stock_reservas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  solicitud_id    uuid not null references public.solicitudes (id),
  item_id         uuid not null references public.solicitud_items (id),
  articulo_id     uuid not null references public.articulos (id),
  cantidad        numeric(12, 2) not null check (cantidad > 0),
  creada_en       timestamptz not null default now(),
  liberada_en     timestamptz,
  liberada_motivo text check (liberada_motivo in ('entregada', 'en_mano', 'compras', 'rechazada', 'cancelada')),
  check ((liberada_en is null) = (liberada_motivo is null))
);
create index stock_reservas_activas_idx on public.stock_reservas (articulo_id) where liberada_en is null;
create index stock_reservas_solicitud_idx on public.stock_reservas (solicitud_id);

-- Una reserva solo se libera, una vez; nunca se borra.
create or replace function privado.validar_reserva_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las reservas no se borran.' using errcode = '42501';
  end if;
  if old.liberada_en is not null
     or (new.id, new.empresa_id, new.solicitud_id, new.item_id, new.articulo_id, new.cantidad, new.creada_en)
        is distinct from (old.id, old.empresa_id, old.solicitud_id, old.item_id, old.articulo_id, old.cantidad, old.creada_en) then
    raise exception 'La reserva no se puede cambiar.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers, RLS y permisos de las tablas (se escriben solo con las funciones de abajo)
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.areas_solicitud for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.areas_solicitud for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.area_solicitud_miembros for each row execute function privado.auditar();
create trigger antes_de_guardar before insert or update on public.tipos_solicitud for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.tipos_solicitud for each row execute function privado.auditar();
create trigger validar before update or delete on public.stock_reservas for each row execute function privado.validar_reserva_stock();
create trigger auditar after insert or update or delete on public.stock_reservas for each row execute function privado.auditar();

alter table public.areas_solicitud enable row level security;
alter table public.area_solicitud_miembros enable row level security;
alter table public.tipos_solicitud enable row level security;
alter table public.stock_reservas enable row level security;

create policy areas_solicitud_ver on public.areas_solicitud for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy area_solicitud_miembros_ver on public.area_solicitud_miembros for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy tipos_solicitud_ver on public.tipos_solicitud for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy stock_reservas_ver on public.stock_reservas for select to authenticated
  using (privado.puede_ver_solicitud(solicitud_id) or privado.tiene_permiso('stock.ver', empresa_id));

revoke all on public.areas_solicitud, public.area_solicitud_miembros, public.tipos_solicitud, public.stock_reservas from anon, authenticated;
grant select on public.areas_solicitud, public.area_solicitud_miembros, public.tipos_solicitud, public.stock_reservas to authenticated;

-- -------------------------------------------------------------------------------------
-- Configuración inicial de cada empresa: Pañol y Compras, y un tipo por categoría.
-- -------------------------------------------------------------------------------------
create or replace function privado.solicitudes_config_inicial(p_empresa uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_panol   uuid;
  v_compras uuid;
begin
  if exists (select 1 from public.areas_solicitud where empresa_id = p_empresa) then
    return;
  end if;
  insert into public.areas_solicitud (empresa_id, nombre, funcion) values (p_empresa, 'Pañol', 'entrega') returning id into v_panol;
  insert into public.areas_solicitud (empresa_id, nombre, funcion) values (p_empresa, 'Compras', 'compras') returning id into v_compras;
  insert into public.tipos_solicitud (empresa_id, nombre, categoria, area_id, orden)
  values (p_empresa, 'Ropa de trabajo', 'ropa', v_panol, 1),
         (p_empresa, 'EPP', 'epp', v_panol, 2),
         (p_empresa, 'Herramienta', 'herramienta', v_panol, 3),
         (p_empresa, 'Repuesto', 'repuesto', v_panol, 4),
         (p_empresa, 'Insumo', 'insumo', v_panol, 5),
         (p_empresa, 'Compra', 'compra', v_compras, 6),
         (p_empresa, 'Servicio externo', 'compra', v_compras, 7);
end;
$$;

create or replace function privado.empresa_nueva_solicitudes()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.solicitudes_config_inicial(new.id);
  return new;
end;
$$;
create trigger solicitudes_config_inicial after insert on public.empresas for each row execute function privado.empresa_nueva_solicitudes();

select privado.solicitudes_config_inicial(e.id) from public.empresas e;

-- -------------------------------------------------------------------------------------
-- Ayudas
-- -------------------------------------------------------------------------------------
-- Primera área activa de esa función (la más vieja).
create or replace function privado.area_solicitud_por_funcion(p_empresa uuid, p_funcion text)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select a.id from public.areas_solicitud a
  where a.empresa_id = p_empresa and a.funcion = p_funcion and a.activo
  order by a.creado_en, a.nombre limit 1;
$$;

-- Stock disponible para pedir: pañol y depósitos (sin las cajas de los técnicos) menos lo reservado.
create or replace function privado.stock_disponible(p_articulo uuid)
returns numeric
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select sum(m.cantidad)
                   from public.stock_movimientos m
                   join public.depositos d on d.id = m.deposito_id and d.activo and d.tipo <> 'movil_tecnico'
                   where m.articulo_id = p_articulo), 0)
       - coalesce((select sum(r.cantidad) from public.stock_reservas r
                   where r.articulo_id = p_articulo and r.liberada_en is null), 0);
$$;

-- Reserva lo que haya (hasta lo pedido) de cada renglón con artículo que todavía no tenga reserva.
create or replace function privado.reservar_solicitud(p_solicitud uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r     record;
  v_hay numeric;
begin
  if not exists (select 1 from public.solicitudes s join public.empresas e on e.id = s.empresa_id
                 where s.id = p_solicitud and e.usa_stock) then
    return;
  end if;
  for r in select i.id, i.empresa_id, i.articulo_id, i.cantidad
           from public.solicitud_items i
           where i.solicitud_id = p_solicitud and i.articulo_id is not null
             and not exists (select 1 from public.stock_reservas x where x.item_id = i.id and x.liberada_en is null)
           order by i.orden loop
    perform pg_advisory_xact_lock(hashtextextended('reserva' || r.articulo_id::text, 0));
    v_hay := least(r.cantidad, greatest(privado.stock_disponible(r.articulo_id), 0));
    if v_hay > 0 then
      insert into public.stock_reservas (empresa_id, solicitud_id, item_id, articulo_id, cantidad)
      values (r.empresa_id, p_solicitud, r.id, r.articulo_id, v_hay);
    end if;
  end loop;
end;
$$;

create or replace function privado.liberar_reservas(p_solicitud uuid, p_motivo text)
returns void
language sql security definer
set search_path = ''
as $$
  update public.stock_reservas set liberada_en = now(), liberada_motivo = p_motivo
  where solicitud_id = p_solicitud and liberada_en is null;
$$;

-- Adónde va una solicitud aprobada: área del tipo; si es de entrega y falta stock (con control de stock), a compras.
create or replace function privado.destino_solicitud(p_solicitud uuid, out estado public.estado_solicitud, out area_id uuid)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  s        public.solicitudes;
  v_func   text;
  v_stock  boolean;
begin
  select * into s from public.solicitudes where id = p_solicitud;
  select a.id, a.funcion into area_id, v_func
    from public.tipos_solicitud t join public.areas_solicitud a on a.id = t.area_id and a.activo
   where t.id = s.tipo_id;
  if area_id is null then
    area_id := privado.area_solicitud_por_funcion(s.empresa_id, 'entrega');
    v_func := 'entrega';
  end if;
  select usa_stock into v_stock from public.empresas where id = s.empresa_id;
  if v_func = 'compras' then
    estado := 'en_compras';
  elsif coalesce(v_stock, false) and not privado.solicitud_con_stock(s.id) then
    estado := 'en_compras';
    area_id := privado.area_solicitud_por_funcion(s.empresa_id, 'compras');
  else
    estado := 'en_panol';
  end if;
end;
$$;

-- Avisos: al área (a sus integrantes, o a quien tiene el permiso si no tiene) y a quien la pidió.
create or replace function privado.avisos_solicitud(p_solicitud public.solicitudes, p_comentario text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_cod  text := privado.codigo_solicitud(p_solicitud.numero);
  v_enl  text := '/admin/solicitudes/' || p_solicitud.id;
  v_area text;
  v_txt  text;
  v_u    uuid;
  v_tipo text;
  v_perm text;
  v_def  text;
begin
  select nombre into v_area from public.areas_solicitud where id = p_solicitud.area_id;
  v_txt := case p_solicitud.estado
    when 'nueva' then 'Nueva solicitud ' || v_cod
    when 'en_panol' then 'Solicitud ' || v_cod || ' en ' || coalesce(v_area, 'el pañol')
    when 'en_compras' then 'Solicitud ' || v_cod || ' en ' || coalesce(v_area, 'compras')
    when 'para_retirar' then 'Solicitud ' || v_cod || ': lista para retirar'
    when 'entregada' then 'Solicitud ' || v_cod || ' entregada'
    when 'rechazada' then 'Rechazaron la solicitud ' || v_cod
    when 'cancelada' then 'Se canceló la solicitud ' || v_cod
  end;
  if p_solicitud.estado = 'nueva' then
    perform privado.avisar_con_permiso('solicitudes.aprobar', p_solicitud.empresa_id, p_solicitud.local_id, 'solicitud.nueva',
      v_txt, coalesce(p_solicitud.motivo, 'Hay que aprobarla.'), v_enl, 'solicitudes', p_solicitud.id);
  elsif p_solicitud.estado in ('en_panol', 'en_compras') then
    if p_solicitud.estado = 'en_panol' then
      v_tipo := 'solicitud.panol'; v_perm := 'entregas.registrar'; v_def := 'Hay que prepararla.';
    else
      v_tipo := 'solicitud.compras'; v_perm := 'solicitudes.gestionar_area'; v_def := 'Falta stock: hay que conseguirlo.';
    end if;
    if exists (select 1 from public.area_solicitud_miembros m join public.membresias x
                 on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
               where m.area_id = p_solicitud.area_id) then
      for v_u in select m.usuario_id from public.area_solicitud_miembros m join public.membresias x
                   on x.usuario_id = m.usuario_id and x.empresa_id = m.empresa_id and x.activo
                 where m.area_id = p_solicitud.area_id loop
        if v_u is distinct from auth.uid() then
          perform privado.notificar(p_solicitud.empresa_id, v_u, v_tipo, v_txt, coalesce(p_comentario, v_def), v_enl,
            'solicitudes', p_solicitud.id);
        end if;
      end loop;
    else
      perform privado.avisar_con_permiso(v_perm, p_solicitud.empresa_id, null, v_tipo, v_txt, coalesce(p_comentario, v_def),
        v_enl, 'solicitudes', p_solicitud.id);
    end if;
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

-- Mueve la solicitud a un estado y área; reserva o libera el stock según corresponda.
create or replace function privado.mover_solicitud(
  p_solicitud uuid, p_estado public.estado_solicitud, p_area uuid, p_comentario text, p_version integer)
returns public.solicitudes
language plpgsql security definer
set search_path = ''
as $$
declare
  s public.solicitudes;
begin
  update public.solicitudes set estado = p_estado, area_id = coalesce(p_area, area_id), version = p_version
   where id = p_solicitud returning * into s;
  if p_estado = 'en_panol' then
    perform privado.reservar_solicitud(s.id);
  elsif p_estado = 'en_compras' then
    perform privado.liberar_reservas(s.id, 'compras');
  elsif p_estado in ('rechazada', 'cancelada') then
    perform privado.liberar_reservas(s.id, p_estado::text);
  end if;
  perform privado.historial_solicitud(s, p_comentario);
  perform privado.avisos_solicitud(s, p_comentario);
  return s;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Crear: con tipo. p_items: [{"articulo_id": uuid|null, "descripcion": text|null, "cantidad": n, "talle": text|null}]
-- -------------------------------------------------------------------------------------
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
    insert into public.solicitud_items (empresa_id, solicitud_id, orden, articulo_id, descripcion, unidad, cantidad, talle)
    select p_empresa, s.id, v_orden, a.id,
           coalesce(a.nombre, left(trim(v_item ->> 'descripcion'), 120)), coalesce(a.unidad, 'u'),
           round((v_item ->> 'cantidad')::numeric, 2), nullif(left(trim(coalesce(v_item ->> 'talle', '')), 10), '')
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

-- La forma anterior (por categoría, la usa la app): toma el primer tipo activo de esa categoría.
create or replace function public.crear_solicitud(
  p_empresa uuid, p_categoria public.categoria_solicitud, p_para uuid, p_local uuid, p_ot uuid,
  p_urgente boolean, p_motivo text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tipo uuid;
begin
  select t.id into v_tipo from public.tipos_solicitud t
   where t.empresa_id = p_empresa and t.categoria = p_categoria and t.activo
   order by t.orden, t.nombre limit 1;
  if v_tipo is null then
    raise exception 'No hay un tipo de pedido activo para eso.' using errcode = '22023';
  end if;
  return public.crear_solicitud_v2(p_empresa, v_tipo, p_para, p_local, p_ot, p_urgente, p_motivo, p_items);
end;
$$;

/*
 * Acciones: aprobar | rechazar | cancelar | a_compras | a_panol | comentar. Devuelve el estado nuevo.
 * Como en ADR 035, pero aprobar deriva por el tipo, y las áreas y la reserva de stock se mueven con el estado.
 */
create or replace function public.cambiar_estado_solicitud(p_solicitud uuid, p_accion text, p_comentario text, p_version integer)
returns public.estado_solicitud
language plpgsql security definer
set search_path = ''
as $$
declare
  s        public.solicitudes;
  v_coment text := nullif(trim(coalesce(p_comentario, '')), '');
  v_ok     boolean;
  d        record;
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

  if p_accion = 'aprobar' then
    select * into d from privado.destino_solicitud(s.id);
    s := privado.mover_solicitud(s.id, d.estado, d.area_id, v_coment, p_version);
  elsif p_accion = 'a_compras' then
    s := privado.mover_solicitud(s.id, 'en_compras', privado.area_solicitud_por_funcion(s.empresa_id, 'compras'), v_coment, p_version);
  elsif p_accion = 'a_panol' then
    s := privado.mover_solicitud(s.id, 'en_panol',
      coalesce((select a.id from public.tipos_solicitud t join public.areas_solicitud a on a.id = t.area_id and a.activo and a.funcion = 'entrega'
                where t.id = s.tipo_id), privado.area_solicitud_por_funcion(s.empresa_id, 'entrega')),
      v_coment, p_version);
  else
    s := privado.mover_solicitud(s.id, (case p_accion when 'rechazar' then 'rechazada' else 'cancelada' end)::public.estado_solicitud,
      null, v_coment, p_version);
  end if;
  return s.estado;
end;
$$;

-- Pasar a otra área (bandeja): quien puede actuar en el estado actual. El estado sigue la función del área.
create or replace function public.derivar_solicitud(p_solicitud uuid, p_area uuid, p_comentario text, p_version integer)
returns public.estado_solicitud
language plpgsql security definer
set search_path = ''
as $$
declare
  s      public.solicitudes;
  a      public.areas_solicitud;
  v_nom  text;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.puede_ver_solicitud(p_solicitud) then
    raise exception 'La solicitud no existe.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if not ((s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id))
          or (s.estado = 'en_compras' and privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id))
          or (s.estado in ('en_panol', 'en_compras') and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id))) then
    raise exception 'No podés hacer esto con la solicitud en este momento.' using errcode = '42501';
  end if;
  select * into a from public.areas_solicitud where id = p_area and empresa_id = s.empresa_id and activo;
  if not found then
    raise exception 'Elegí un área activa.' using errcode = '22023';
  end if;
  if a.id = s.area_id then
    raise exception 'La solicitud ya está en esa área.' using errcode = '22023';
  end if;
  v_nom := 'Pasó a ' || a.nombre || coalesce(': ' || nullif(trim(coalesce(p_comentario, '')), ''), '.');
  s := privado.mover_solicitud(s.id, (case a.funcion when 'compras' then 'en_compras' else 'en_panol' end)::public.estado_solicitud,
    a.id, left(v_nom, 500), p_version);
  return s.estado;
end;
$$;

/*
 * El área de entrega arma la entrega. p_modo 'retiro' (en un sitio, firma al retirar) o 'en_mano' (ADR 083).
 * Con control de stock y artículos del catálogo, p_deposito es obligatorio: en mano se descuenta al registrarla;
 * para retirar, cuando el técnico firma.
 */
drop function public.preparar_entrega_solicitud(uuid, uuid, text, integer);
create or replace function public.preparar_entrega_solicitud(
  p_solicitud uuid, p_sitio uuid, p_nota text, p_version integer, p_modo text default 'retiro', p_deposito uuid default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  s         public.solicitudes;
  v_items   jsonb;
  v_entrega uuid;
  v_stock   boolean;
  v_saldo   numeric;
  r         record;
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
  if coalesce(p_modo, 'retiro') not in ('retiro', 'en_mano') then
    raise exception 'Elegí cómo se entrega.' using errcode = '22023';
  end if;
  select e.usa_stock and exists (select 1 from public.solicitud_items i where i.solicitud_id = s.id and i.articulo_id is not null)
    into v_stock from public.empresas e where e.id = s.empresa_id;
  if v_stock then
    if p_deposito is null then
      raise exception 'Elegí de qué depósito sale.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.depositos d where d.id = p_deposito and d.empresa_id = s.empresa_id and d.activo) then
      raise exception 'Elegí un depósito activo de la empresa.' using errcode = '22023';
    end if;
  end if;

  select jsonb_agg(jsonb_build_object(
           'articulo_id', i.articulo_id,
           'descripcion', i.descripcion || coalesce(' (talle ' || i.talle || ')', ''),
           'categoria', case s.categoria when 'compra' then 'otro' else s.categoria::text end,
           'cantidad', i.cantidad) order by i.orden)
    into v_items
  from public.solicitud_items i
  where i.solicitud_id = s.id;

  if coalesce(p_modo, 'retiro') = 'en_mano' then
    -- Descuenta del depósito en el momento (valida el saldo); la reserva ya no hace falta.
    v_entrega := public.registrar_entrega_en_mano(s.empresa_id, s.para_usuario_id, case when v_stock then p_deposito end,
      coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
    perform privado.liberar_reservas(s.id, 'en_mano');
  else
    if p_sitio is null then
      raise exception 'Elegí dónde retira.' using errcode = '22023';
    end if;
    if v_stock then
      for r in select articulo_id, sum(cantidad) as cantidad from public.solicitud_items
               where solicitud_id = s.id and articulo_id is not null group by articulo_id loop
        v_saldo := privado.saldo_stock(r.articulo_id, p_deposito);
        if r.cantidad > v_saldo then
          raise exception 'No hay stock suficiente de % en el depósito (hay %).',
            (select nombre from public.articulos where id = r.articulo_id), trim(to_char(v_saldo, 'FM9999999990.##'))
            using errcode = '22023';
        end if;
      end loop;
    end if;
    v_entrega := public.guardar_entrega_programada(s.empresa_id, null, s.para_usuario_id, p_sitio,
      coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
  end if;

  update public.solicitudes
     set estado = 'para_retirar', entrega_id = v_entrega,
         deposito_id = case when v_stock and coalesce(p_modo, 'retiro') = 'retiro' then p_deposito end,
         version = p_version
   where id = s.id returning * into s;
  perform privado.historial_solicitud(s, p_nota);
  perform privado.avisos_solicitud(s, null);
  return v_entrega;
end;
$$;

-- Cuando el técnico firma, la solicitud queda entregada y (si se retiró con depósito) sale del stock;
-- si se cancela, vuelve al área de entrega.
create or replace function privado.solicitud_sigue_entrega()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  s     public.solicitudes;
  v_tec text;
begin
  if new.estado is not distinct from old.estado or new.estado = 'pendiente' then
    return null;
  end if;
  for s in select * from public.solicitudes where entrega_id = new.id and estado = 'para_retirar' for update loop
    if new.estado = 'entregada' and s.deposito_id is not null then
      select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'el técnico') into v_tec
        from public.usuarios where id = s.para_usuario_id;
      insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, grupo_id, registrado_por)
      select s.empresa_id, i.articulo_id, s.deposito_id, 'egreso', -sum(i.cantidad),
             left(format('Solicitud %s entregada a %s', privado.codigo_solicitud(s.numero), v_tec), 300),
             new.id, coalesce(auth.uid(), new.creado_por, s.actualizado_por, s.solicitante_id)
      from public.solicitud_items i
      where i.solicitud_id = s.id and i.articulo_id is not null
      group by i.articulo_id;
    end if;
    if new.estado = 'entregada' then
      perform privado.liberar_reservas(s.id, 'entregada');
    end if;
    update public.solicitudes
       set estado = case when new.estado = 'entregada' then 'entregada' else 'en_panol' end::public.estado_solicitud,
           entrega_id = case when new.estado = 'entregada' then entrega_id end,
           deposito_id = case when new.estado = 'entregada' then deposito_id end
     where id = s.id
    returning * into s;
    perform privado.historial_solicitud(s, case when new.estado = 'cancelada' then 'Entrega cancelada: ' || new.motivo_cancelacion end);
    perform privado.avisos_solicitud(s, null);
  end loop;
  return null;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Configuración (configuracion.administrar)
-- -------------------------------------------------------------------------------------
create or replace function public.guardar_area_solicitud(
  p_empresa uuid, p_id uuid, p_nombre text, p_funcion text, p_activo boolean, p_miembros uuid[], p_version integer default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id  uuid := p_id;
  v_nom text := trim(coalesce(p_nombre, ''));
begin
  if not privado.tiene_permiso('configuracion.administrar', p_empresa) then
    raise exception 'No tenés permiso para configurar las solicitudes.' using errcode = '42501';
  end if;
  if length(v_nom) not between 1 and 60 then
    raise exception 'Ingresá el nombre del área (hasta 60 letras).' using errcode = '22023';
  end if;
  if p_funcion not in ('entrega', 'compras') then
    raise exception 'Elegí qué hace el área.' using errcode = '22023';
  end if;
  if exists (select 1 from public.areas_solicitud a where a.empresa_id = p_empresa and lower(a.nombre) = lower(v_nom)
             and a.id is distinct from p_id) then
    raise exception 'Ya hay un área con ese nombre.' using errcode = '23505';
  end if;
  if exists (select 1 from unnest(coalesce(p_miembros, '{}')) u
             where not exists (select 1 from public.membresias m where m.usuario_id = u and m.empresa_id = p_empresa and m.activo)) then
    raise exception 'Elegí personas activas de la empresa.' using errcode = '22023';
  end if;
  if v_id is null then
    insert into public.areas_solicitud (empresa_id, nombre, funcion, activo)
    values (p_empresa, v_nom, p_funcion, coalesce(p_activo, true)) returning id into v_id;
  else
    update public.areas_solicitud set nombre = v_nom, funcion = p_funcion, activo = coalesce(p_activo, true), version = p_version
     where id = v_id and empresa_id = p_empresa;
    if not found then
      raise exception 'El área no existe.' using errcode = '22023';
    end if;
  end if;
  delete from public.area_solicitud_miembros
   where area_id = v_id and not (usuario_id = any (coalesce(p_miembros, '{}')));
  insert into public.area_solicitud_miembros (empresa_id, area_id, usuario_id)
  select distinct p_empresa, v_id, u from unnest(coalesce(p_miembros, '{}')) u
  on conflict (area_id, usuario_id) do nothing;
  return v_id;
end;
$$;

create or replace function public.guardar_tipo_solicitud(
  p_empresa uuid, p_id uuid, p_nombre text, p_categoria public.categoria_solicitud, p_requiere_aprobacion boolean,
  p_requiere_local boolean, p_area uuid, p_activo boolean, p_version integer default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id  uuid := p_id;
  v_nom text := trim(coalesce(p_nombre, ''));
begin
  if not privado.tiene_permiso('configuracion.administrar', p_empresa) then
    raise exception 'No tenés permiso para configurar las solicitudes.' using errcode = '42501';
  end if;
  if length(v_nom) not between 1 and 60 then
    raise exception 'Ingresá el nombre del tipo (hasta 60 letras).' using errcode = '22023';
  end if;
  if p_categoria is null then
    raise exception 'Elegí la categoría.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.areas_solicitud a where a.id = p_area and a.empresa_id = p_empresa and a.activo) then
    raise exception 'Elegí un área activa.' using errcode = '22023';
  end if;
  if exists (select 1 from public.tipos_solicitud t where t.empresa_id = p_empresa and lower(t.nombre) = lower(v_nom)
             and t.id is distinct from p_id) then
    raise exception 'Ya hay un tipo con ese nombre.' using errcode = '23505';
  end if;
  if v_id is null then
    insert into public.tipos_solicitud (empresa_id, nombre, categoria, requiere_aprobacion, requiere_local, area_id, activo, orden)
    values (p_empresa, v_nom, p_categoria, coalesce(p_requiere_aprobacion, true), coalesce(p_requiere_local, false), p_area,
            coalesce(p_activo, true),
            (select coalesce(max(orden), 0) + 1 from public.tipos_solicitud where empresa_id = p_empresa))
    returning id into v_id;
  else
    update public.tipos_solicitud
       set nombre = v_nom, categoria = p_categoria, requiere_aprobacion = coalesce(p_requiere_aprobacion, true),
           requiere_local = coalesce(p_requiere_local, false), area_id = p_area, activo = coalesce(p_activo, true), version = p_version
     where id = v_id and empresa_id = p_empresa;
    if not found then
      raise exception 'El tipo no existe.' using errcode = '22023';
    end if;
  end if;
  return v_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Fotos y archivos en la solicitud: los ve y los sube quien ve la solicitud.
-- -------------------------------------------------------------------------------------
alter table public.archivos drop constraint archivos_entidad_check;
alter table public.archivos add constraint archivos_entidad_check check (entidad in ('documento', 'auditoria_item', 'ticket', 'orden', 'solicitud'));

create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    select i.respuesta_id, i.prestada_a into v_resp, v_prestada from public.auditoria_items i where i.id = p_id and i.empresa_id = p_empresa;
    return found and (privado.ve_respuesta_auditoria(v_resp) or v_prestada = auth.uid());
  elsif p_entidad = 'ticket' then
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa) and privado.puede_ver_ticket(p_id);
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  end if;
  return false;
end;
$$;

create or replace function privado.puede_subir_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.subir', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    return exists (select 1 from public.auditoria_items i join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.id = p_id and i.empresa_id = p_empresa and r.tecnico_id = auth.uid()
                     and r.estado = 'pendiente' and privado.es_miembro(p_empresa));
  elsif p_entidad = 'ticket' then
    return exists (select 1 from public.tickets t where t.id = p_id and t.empresa_id = p_empresa) and privado.puede_ver_ticket(p_id);
  elsif p_entidad = 'orden' then
    return exists (select 1 from public.ordenes_trabajo o where o.id = p_id and o.empresa_id = p_empresa)
       and privado.puede_en_ot('ordenes.ver', p_id);
  elsif p_entidad = 'solicitud' then
    return exists (select 1 from public.solicitudes s where s.id = p_id and s.empresa_id = p_empresa)
       and privado.puede_ver_solicitud(p_id);
  end if;
  return false;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Datos que ya había: tipo por categoría y área por estado; reservar lo que está en el pañol.
-- -------------------------------------------------------------------------------------
update public.solicitudes s
   set tipo_id = (select t.id from public.tipos_solicitud t where t.empresa_id = s.empresa_id and t.categoria = s.categoria
                  order by t.orden limit 1),
       area_id = case when s.estado = 'en_compras' then privado.area_solicitud_por_funcion(s.empresa_id, 'compras')
                      when s.estado in ('en_panol', 'para_retirar', 'entregada') then privado.area_solicitud_por_funcion(s.empresa_id, 'entrega')
                 end;
select privado.reservar_solicitud(s.id) from public.solicitudes s where s.estado = 'en_panol';

-- -------------------------------------------------------------------------------------
-- Permisos de las funciones
-- -------------------------------------------------------------------------------------
revoke all on function privado.solicitudes_config_inicial(uuid) from public, anon, authenticated;
revoke all on function privado.empresa_nueva_solicitudes() from public;
revoke all on function privado.area_solicitud_por_funcion(uuid, text) from public, anon, authenticated;
revoke all on function privado.reservar_solicitud(uuid) from public, anon, authenticated;
revoke all on function privado.liberar_reservas(uuid, text) from public, anon, authenticated;
revoke all on function privado.destino_solicitud(uuid) from public, anon, authenticated;
revoke all on function privado.mover_solicitud(uuid, public.estado_solicitud, uuid, text, integer) from public, anon, authenticated;
revoke all on function privado.validar_reserva_stock() from public;
revoke all on function public.crear_solicitud_v2(uuid, uuid, uuid, uuid, uuid, boolean, text, jsonb) from public, anon;
grant execute on function public.crear_solicitud_v2(uuid, uuid, uuid, uuid, uuid, boolean, text, jsonb) to authenticated;
revoke all on function public.derivar_solicitud(uuid, uuid, text, integer) from public, anon;
grant execute on function public.derivar_solicitud(uuid, uuid, text, integer) to authenticated;
revoke all on function public.preparar_entrega_solicitud(uuid, uuid, text, integer, text, uuid) from public, anon;
grant execute on function public.preparar_entrega_solicitud(uuid, uuid, text, integer, text, uuid) to authenticated;
revoke all on function public.guardar_area_solicitud(uuid, uuid, text, text, boolean, uuid[], integer) from public, anon;
grant execute on function public.guardar_area_solicitud(uuid, uuid, text, text, boolean, uuid[], integer) to authenticated;
revoke all on function public.guardar_tipo_solicitud(uuid, uuid, text, public.categoria_solicitud, boolean, boolean, uuid, boolean, integer) from public, anon;
grant execute on function public.guardar_tipo_solicitud(uuid, uuid, text, public.categoria_solicitud, boolean, boolean, uuid, boolean, integer) to authenticated;
