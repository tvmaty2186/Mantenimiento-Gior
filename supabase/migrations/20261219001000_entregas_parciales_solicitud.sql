-- =====================================================================================
-- Entregas parciales de solicitudes (ADR 129)
--
-- · Una solicitud se puede entregar en varias veces: el pañol elige cuánto de cada renglón sale en cada entrega.
-- · public.solicitud_entregas: qué renglón de la solicitud y cuánto salió en cada entrega (solo INSERT).
-- · Por renglón se calcula: entregado (entregas firmadas), en camino (entregas pendientes) y falta.
-- · La solicitud queda "Entregada" cuando se firmó todo; "Lista para retirar" cuando lo que falta ya está en camino;
--   si todavía falta preparar algo, sigue en el pañol.
-- · La reserva de stock cubre solo lo que todavía no salió del depósito.
-- · public.entregar_solicitud arma una entrega con las cantidades elegidas; preparar_entrega_solicitud entrega todo.
-- · public.solicitudes_para_entregar: lo que el pañol tiene para entregar, con lo que falta de cada pedido.
-- =====================================================================================

create table public.solicitud_entregas (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  solicitud_id uuid not null references public.solicitudes (id),
  item_id      uuid not null references public.solicitud_items (id),
  entrega_id   uuid not null references public.entregas_programadas (id),
  cantidad     numeric(12, 2) not null check (cantidad > 0),
  -- Para retirar con control de stock: de qué depósito sale cuando el técnico firma.
  deposito_id  uuid references public.depositos (id),
  creado_en    timestamptz not null default now(),
  creado_por   uuid references public.usuarios (id) default auth.uid(),
  unique (entrega_id, item_id)
);
create index solicitud_entregas_solicitud_idx on public.solicitud_entregas (solicitud_id);
create index solicitud_entregas_item_idx on public.solicitud_entregas (item_id);

create trigger impedir_cambios before update or delete on public.solicitud_entregas
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.solicitud_entregas
  for each row execute function privado.auditar();

alter table public.solicitud_entregas enable row level security;
create policy solicitud_entregas_ver on public.solicitud_entregas for select to authenticated
  using (privado.puede_ver_solicitud(solicitud_id) or privado.tiene_permiso('entregas.ver', empresa_id));
revoke all on public.solicitud_entregas from anon, authenticated;
grant select on public.solicitud_entregas to authenticated;

-- Una reserva también se libera para volver a reservar otra cantidad.
alter table public.stock_reservas drop constraint stock_reservas_liberada_motivo_check;
alter table public.stock_reservas add constraint stock_reservas_liberada_motivo_check
  check (liberada_motivo in ('entregada', 'en_mano', 'compras', 'rechazada', 'cancelada', 'ajuste'));

-- Lo que ya se armó de cada solicitud, con las entregas que estaban hechas (todo lo pedido en una entrega).
insert into public.solicitud_entregas (empresa_id, solicitud_id, item_id, entrega_id, cantidad, deposito_id, creado_en, creado_por)
select s.empresa_id, s.id, i.id, e.id, i.cantidad,
       case when e.modo = 'retiro' then s.deposito_id end, e.creado_en, e.creado_por
from public.solicitudes s
join public.entregas_programadas e on e.id = s.entrega_id
join public.solicitud_items i on i.solicitud_id = s.id;

-- -------------------------------------------------------------------------------------
-- Cantidades por renglón
-- -------------------------------------------------------------------------------------
create or replace function privado.cantidades_solicitud(p_solicitud uuid)
returns table (item_id uuid, orden smallint, articulo_id uuid, descripcion text, unidad text, talle text,
               cantidad numeric, entregada numeric, en_camino numeric, descontada numeric, falta numeric)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.orden, i.articulo_id, i.descripcion, i.unidad, i.talle, i.cantidad,
         coalesce(x.entregada, 0), coalesce(x.en_camino, 0), coalesce(x.descontada, 0),
         greatest(i.cantidad - coalesce(x.entregada, 0) - coalesce(x.en_camino, 0), 0)
  from public.solicitud_items i
  left join lateral (
    select sum(l.cantidad) filter (where e.estado = 'entregada') as entregada,
           sum(l.cantidad) filter (where e.estado = 'pendiente') as en_camino,
           -- Ya salió del depósito: en mano al registrarla; para retirar, al firmar.
           sum(l.cantidad) filter (where (e.modo = 'en_mano' and e.estado <> 'cancelada')
                                      or (e.modo = 'retiro' and e.estado = 'entregada')) as descontada
    from public.solicitud_entregas l
    join public.entregas_programadas e on e.id = l.entrega_id
    where l.item_id = i.id
  ) x on true
  where i.solicitud_id = p_solicitud;
$$;

-- Reserva lo que haya de lo que todavía no salió del depósito; si cambia la cantidad, la reserva se renueva.
create or replace function privado.reservar_solicitud(p_solicitud uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r       record;
  v_res   numeric;
  v_hay   numeric;
  v_emp   uuid;
begin
  select s.empresa_id into v_emp from public.solicitudes s join public.empresas e on e.id = s.empresa_id
   where s.id = p_solicitud and e.usa_stock;
  if v_emp is null then
    return;
  end if;
  for r in select c.item_id, c.articulo_id, c.cantidad - c.descontada as resta
           from privado.cantidades_solicitud(p_solicitud) c
           where c.articulo_id is not null
           order by c.orden loop
    perform pg_advisory_xact_lock(hashtextextended('reserva' || r.articulo_id::text, 0));
    select coalesce(sum(x.cantidad), 0) into v_res from public.stock_reservas x where x.item_id = r.item_id and x.liberada_en is null;
    -- Lo que hay libre más lo que ya tiene reservado este renglón.
    v_hay := greatest(least(r.resta, greatest(privado.stock_disponible(r.articulo_id), 0) + v_res), 0);
    if v_hay <> v_res then
      update public.stock_reservas set liberada_en = now(), liberada_motivo = 'ajuste'
       where item_id = r.item_id and liberada_en is null;
      if v_hay > 0 then
        insert into public.stock_reservas (empresa_id, solicitud_id, item_id, articulo_id, cantidad)
        values (v_emp, p_solicitud, r.item_id, r.articulo_id, v_hay);
      end if;
    end if;
  end loop;
end;
$$;

-- Cantidades como texto corto: "Guantes: 2 par; Lámpara: 1 u".
create or replace function privado.texto_cantidades(p_items jsonb)
returns text
language sql immutable
set search_path = ''
as $$
  select string_agg((x ->> 'descripcion') || ': ' || trim(to_char((x ->> 'cantidad')::numeric, 'FM9999999990.##'))
                    || ' ' || coalesce(x ->> 'unidad', 'u'), '; ')
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) x;
$$;

/*
 * Pone la solicitud en el estado que le toca por lo entregado y lo que está en camino, y reajusta la reserva.
 * Solo se mueve entre En pañol, Lista para retirar y Entregada. Devuelve si cambió el estado.
 */
create or replace function privado.recalcular_solicitud(p_solicitud uuid, p_version integer default null)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  s          public.solicitudes;
  cambio     boolean;
  v_falta    numeric;
  v_camino   numeric;
  v_estado   public.estado_solicitud;
  v_ultima   uuid;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if s.estado not in ('en_panol', 'para_retirar') then
    return false;
  end if;
  select coalesce(sum(c.falta), 0), coalesce(sum(c.en_camino), 0) into v_falta, v_camino
    from privado.cantidades_solicitud(s.id) c;
  v_estado := case when v_falta = 0 and v_camino = 0 then 'entregada'
                   when v_falta = 0 then 'para_retirar'
                   else 'en_panol' end;
  -- La última entrega pendiente (la que hay que retirar o confirmar); si no hay, la última que se hizo.
  select l.entrega_id into v_ultima
    from public.solicitud_entregas l join public.entregas_programadas e on e.id = l.entrega_id
   where l.solicitud_id = s.id and e.estado <> 'cancelada'
   order by (e.estado = 'pendiente') desc, e.numero desc limit 1;
  if v_estado = 'entregada' then
    perform privado.liberar_reservas(s.id, 'entregada');
  else
    perform privado.reservar_solicitud(s.id);
  end if;
  cambio := v_estado <> s.estado;
  update public.solicitudes
     set estado = v_estado, entrega_id = v_ultima, version = coalesce(p_version, s.version),
         deposito_id = (select l.deposito_id from public.solicitud_entregas l where l.entrega_id = v_ultima and l.solicitud_id = s.id limit 1)
   where id = s.id;
  return cambio;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Entregar (todo o una parte)
-- p_items: [{"item_id": uuid, "cantidad": n}] (renglones de la solicitud); null = todo lo que falta.
-- -------------------------------------------------------------------------------------
create or replace function public.entregar_solicitud(
  p_solicitud uuid, p_items jsonb, p_modo text, p_sitio uuid, p_deposito uuid, p_nota text, p_version integer)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  s         public.solicitudes;
  v_modo    text := coalesce(p_modo, 'retiro');
  v_elegido jsonb;
  v_items   jsonb;
  v_entrega uuid;
  v_stock   boolean;
  v_saldo   numeric;
  v_cambio  boolean;
  v_falta   text;
  v_texto   text;
  v_u       uuid;
  r         record;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.tiene_permiso('entregas.registrar', s.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if s.estado not in ('en_panol', 'para_retirar') then
    raise exception 'La solicitud no está en el pañol.' using errcode = '22023';
  end if;
  if v_modo not in ('retiro', 'en_mano') then
    raise exception 'Elegí cómo se entrega.' using errcode = '22023';
  end if;
  if p_items is not null and jsonb_typeof(p_items) <> 'array' then
    raise exception 'Elegí qué se entrega.' using errcode = '22023';
  end if;

  -- Lo elegido, renglón por renglón (sin renglones repetidos ni de otra solicitud).
  if p_items is not null and exists (
       select 1 from jsonb_array_elements(p_items) x
       where (x ->> 'item_id') is null
          or not exists (select 1 from public.solicitud_items i where i.id = (x ->> 'item_id')::uuid and i.solicitud_id = s.id)) then
    raise exception 'Elegí renglones de esta solicitud.' using errcode = '22023';
  end if;
  if p_items is not null and (select count(*) <> count(distinct x ->> 'item_id') from jsonb_array_elements(p_items) x) then
    raise exception 'Cada renglón va una sola vez.' using errcode = '22023';
  end if;
  select jsonb_agg(jsonb_build_object(
           'item_id', c.item_id, 'articulo_id', c.articulo_id, 'falta', c.falta, 'unidad', c.unidad,
           'descripcion', c.descripcion || coalesce(' (talle ' || c.talle || ')', ''),
           'cantidad', case when p_items is null then c.falta
                            else round(coalesce((select (x ->> 'cantidad')::numeric from jsonb_array_elements(p_items) x
                                                 where (x ->> 'item_id')::uuid = c.item_id), 0), 2) end) order by c.orden)
    into v_elegido
  from privado.cantidades_solicitud(s.id) c;
  if exists (select 1 from jsonb_array_elements(v_elegido) x where (x ->> 'cantidad')::numeric < 0) then
    raise exception 'La cantidad no puede ser negativa.' using errcode = '22023';
  end if;
  for r in select x from jsonb_array_elements(v_elegido) x where (x ->> 'cantidad')::numeric > (x ->> 'falta')::numeric loop
    raise exception 'De % falta entregar %.', r.x ->> 'descripcion',
      trim(to_char((r.x ->> 'falta')::numeric, 'FM9999999990.##')) using errcode = '22023';
  end loop;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_elegido
    from jsonb_array_elements(v_elegido) x where (x ->> 'cantidad')::numeric > 0;
  if jsonb_array_length(v_elegido) = 0 then
    raise exception 'No queda nada para entregar: poné cuánto sale de cada renglón.' using errcode = '22023';
  end if;

  select e.usa_stock and exists (select 1 from jsonb_array_elements(v_elegido) x where (x ->> 'articulo_id') is not null)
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
           'articulo_id', x ->> 'articulo_id',
           'descripcion', x ->> 'descripcion',
           'categoria', case s.categoria when 'compra' then 'otro' else s.categoria::text end,
           'cantidad', (x ->> 'cantidad')::numeric))
    into v_items
  from jsonb_array_elements(v_elegido) x;

  if v_modo = 'en_mano' then
    -- Descuenta del depósito en el momento (valida el saldo).
    v_entrega := public.registrar_entrega_en_mano(s.empresa_id, s.para_usuario_id, case when v_stock then p_deposito end,
      coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
  else
    if p_sitio is null then
      raise exception 'Elegí dónde retira.' using errcode = '22023';
    end if;
    if v_stock then
      for r in select (x ->> 'articulo_id')::uuid as articulo_id, sum((x ->> 'cantidad')::numeric) as cantidad
               from jsonb_array_elements(v_elegido) x where (x ->> 'articulo_id') is not null group by 1 loop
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

  insert into public.solicitud_entregas (empresa_id, solicitud_id, item_id, entrega_id, cantidad, deposito_id)
  select s.empresa_id, s.id, (x ->> 'item_id')::uuid, v_entrega, (x ->> 'cantidad')::numeric,
         case when v_stock and v_modo = 'retiro' and (x ->> 'articulo_id') is not null then p_deposito end
  from jsonb_array_elements(v_elegido) x;

  v_cambio := privado.recalcular_solicitud(p_solicitud, p_version);
  select * into s from public.solicitudes where id = p_solicitud;

  select privado.texto_cantidades(jsonb_agg(jsonb_build_object('descripcion', c.descripcion, 'cantidad', c.falta, 'unidad', c.unidad)
                                            order by c.orden))
    into v_falta from privado.cantidades_solicitud(s.id) c where c.falta > 0;
  v_texto := format('Entrega ENT-%s: %s.', lpad((select numero::text from public.entregas_programadas where id = v_entrega), 6, '0'),
                    privado.texto_cantidades(v_elegido))
             || coalesce(' Falta: ' || v_falta || '.', '')
             || coalesce(' ' || nullif(trim(coalesce(p_nota, '')), ''), '');
  perform privado.historial_solicitud(s, v_texto);
  if v_cambio then
    perform privado.avisos_solicitud(s, null);
  else
    -- Entrega parcial: le cuenta a quien la pidió qué sale ahora y qué falta.
    for v_u in select distinct x from unnest(array[s.solicitante_id, s.para_usuario_id]) x loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(s.empresa_id, v_u, 'solicitud.estado',
          'Solicitud ' || privado.codigo_solicitud(s.numero) || ': entrega parcial', left(v_texto, 300),
          '/admin/solicitudes/' || s.id, 'solicitudes', s.id);
      end if;
    end loop;
  end if;
  return v_entrega;
end;
$$;

-- Como antes: entrega todo lo que falta.
create or replace function public.preparar_entrega_solicitud(
  p_solicitud uuid, p_sitio uuid, p_nota text, p_version integer, p_modo text default 'retiro', p_deposito uuid default null)
returns uuid
language sql security definer
set search_path = ''
as $$
  select public.entregar_solicitud(p_solicitud, null, p_modo, p_sitio, p_deposito, p_nota, p_version);
$$;

-- Cuando una entrega se firma o se cancela, la solicitud se pone al día (y lo que se retiró sale del stock).
create or replace function privado.solicitud_sigue_entrega()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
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
             new.id, coalesce(auth.uid(), new.creado_por, s.actualizado_por, s.solicitante_id)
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
$$;

-- Lo que salió de una solicitud no se cambia desde la entrega: se cancela y se prepara otra desde la solicitud.
create or replace function privado.impedir_editar_entrega_solicitud()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.solicitud_entregas l where l.entrega_id = old.entrega_id) then
    raise exception 'Esta entrega es de una solicitud: cancelala y prepará otra desde la solicitud.' using errcode = '22023';
  end if;
  return old;
end;
$$;
create trigger impedir_editar_entrega_solicitud before delete on public.entregas_programadas_items
  for each row execute function privado.impedir_editar_entrega_solicitud();

-- -------------------------------------------------------------------------------------
-- Consultas
-- -------------------------------------------------------------------------------------
-- Las entregas de una solicitud, con cuánto de cada renglón salió en cada una.
create or replace function public.entregas_de_solicitud(p_solicitud uuid)
returns table (entrega_id uuid, numero bigint, modo text, estado text, creado_en timestamptz, item_id uuid, cantidad numeric)
language sql stable security definer
set search_path = ''
as $$
  select e.id, e.numero, e.modo, e.estado::text, e.creado_en, l.item_id, l.cantidad
  from public.solicitud_entregas l
  join public.entregas_programadas e on e.id = l.entrega_id
  where l.solicitud_id = p_solicitud and privado.puede_ver_solicitud(p_solicitud)
  order by e.creado_en, e.numero;
$$;

-- Lo que el pañol tiene para entregar: solicitudes en el pañol o listas para retirar, con lo que falta de cada renglón.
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
      'items', (select jsonb_agg(jsonb_build_object(
                  'id', c.item_id, 'descripcion', c.descripcion, 'unidad', c.unidad, 'talle', c.talle,
                  'cantidad', c.cantidad, 'entregada', c.entregada, 'en_camino', c.en_camino, 'falta', c.falta) order by c.orden)
                from privado.cantidades_solicitud(s.id) c)) as x
    from public.solicitudes s
    left join public.usuarios u on u.id = s.para_usuario_id
    left join public.locales l on l.id = s.local_id
    where s.empresa_id = p_empresa
      and s.estado in ('en_panol', 'para_retirar')
      and s.categoria <> 'herramienta'
      and privado.tiene_permiso('entregas.registrar', p_empresa)
  ) t;
$$;

revoke all on function privado.cantidades_solicitud(uuid) from public, anon, authenticated;
revoke all on function privado.texto_cantidades(jsonb) from public, anon, authenticated;
revoke all on function privado.recalcular_solicitud(uuid, integer) from public, anon, authenticated;
revoke all on function privado.impedir_editar_entrega_solicitud() from public, anon, authenticated;
revoke all on function public.entregar_solicitud(uuid, jsonb, text, uuid, uuid, text, integer) from public, anon;
grant execute on function public.entregar_solicitud(uuid, jsonb, text, uuid, uuid, text, integer) to authenticated;
revoke all on function public.entregas_de_solicitud(uuid) from public, anon;
grant execute on function public.entregas_de_solicitud(uuid) to authenticated;
revoke all on function public.solicitudes_para_entregar(uuid) from public, anon;
grant execute on function public.solicitudes_para_entregar(uuid) to authenticated;
