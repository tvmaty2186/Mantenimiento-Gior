-- =====================================================================================
-- ADR 169 – Pedidos: solicitudes y entregas en una sola pantalla (pedido del dueño, 29/12).
--   · Nada espera autorización: los tipos de pedido nacen y quedan sin aprobación; se rechaza o se cancela si hace falta.
--   · Sin stock en el sistema igual va al pañol y se entrega: el saldo queda en negativo hasta que se carga el ingreso.
--   · Entregar en un toque: el depósito y el lugar de retiro se eligen solos si no se indican.
--   · Desde "En compras" también se entrega lo que hay; lo que falta sigue en compras.
--   · Lo que se retira lo cierra el técnico con su firma: el pañol no registra nada más.
--   · public.pedidos(): la lista única (pedidos y entregas sin pedido).
-- =====================================================================================

-- ---- Sin autorización ----
alter table public.tipos_solicitud alter column requiere_aprobacion set default false;
update public.tipos_solicitud set requiere_aprobacion = false where requiere_aprobacion;

-- ---- A dónde va un pedido: al sector de su tipo. La falta de stock no lo manda a compras. ----
create or replace function privado.destino_solicitud(p_solicitud uuid, out estado public.estado_solicitud, out area_id uuid)
returns record language plpgsql stable security definer set search_path = '' as $$
declare
  s      public.solicitudes;
  v_func text;
begin
  select * into s from public.solicitudes where id = p_solicitud;
  select a.id, a.funcion into area_id, v_func
    from public.tipos_solicitud t join public.areas_solicitud a on a.id = t.area_id and a.activo
   where t.id = s.tipo_id;
  if area_id is null then
    area_id := privado.area_solicitud_por_funcion(s.empresa_id, 'entrega');
    v_func := 'entrega';
  end if;
  estado := case when v_func = 'compras' then 'en_compras' else 'en_panol' end;
end;
$$;

-- ---- De qué depósito sale, si nadie lo elige ----
-- El que alcanza para más renglones; si empatan, el que tiene más y después el central. Nunca la caja de un técnico.
create function privado.deposito_para(p_empresa uuid, p_items jsonb)
returns uuid language sql stable security definer set search_path = '' as $$
  select d.id
  from public.depositos d
  left join lateral (
    select count(*) filter (where s.saldo >= x.cantidad) as alcanza, sum(least(greatest(s.saldo, 0), x.cantidad)) as hay
    from (select (i ->> 'articulo_id')::uuid as articulo_id, sum((i ->> 'cantidad')::numeric) as cantidad
          from jsonb_array_elements(p_items) i where (i ->> 'articulo_id') is not null group by 1) x
    cross join lateral (select privado.saldo_stock(x.articulo_id, d.id) as saldo) s
  ) c on true
  where d.empresa_id = p_empresa and d.activo and d.tipo <> 'movil_tecnico'
  order by coalesce(c.alcanza, 0) desc, coalesce(c.hay, 0) desc, (d.tipo = 'central') desc, d.nombre
  limit 1;
$$;
revoke all on function privado.deposito_para(uuid, jsonb) from public, anon, authenticated;

-- ---- Avisos: quién pidió qué, y uno solo por entrega ----
create or replace function privado.avisos_solicitud(p_solicitud public.solicitudes, p_comentario text)
returns void language plpgsql security definer set search_path = '' as $$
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
      'Pedido nuevo ' || v_cod, coalesce(p_solicitud.motivo, 'Hay que aprobarlo.'), v_enl, 'solicitudes', p_solicitud.id);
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
$$;

-- ---- En compras se puede entregar lo que hay; lo que falta sigue en compras ----
create or replace function privado.recalcular_solicitud(p_solicitud uuid, p_version integer default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  s          public.solicitudes;
  cambio     boolean;
  v_falta    numeric;
  v_camino   numeric;
  v_estado   public.estado_solicitud;
  v_ultima   uuid;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if s.estado not in ('en_panol', 'en_compras', 'para_retirar') then
    return false;
  end if;
  select coalesce(sum(c.falta), 0), coalesce(sum(c.en_camino), 0) into v_falta, v_camino
    from privado.cantidades_solicitud(s.id) c;
  v_estado := case when v_falta = 0 and v_camino = 0 then 'entregada'
                   when v_falta = 0 then 'para_retirar'
                   when s.estado = 'en_compras' then 'en_compras'
                   else 'en_panol' end;
  -- La última entrega pendiente (la que hay que retirar o confirmar); si no hay, la última que se hizo.
  select l.entrega_id into v_ultima
    from public.solicitud_entregas l join public.entregas_programadas e on e.id = l.entrega_id
   where l.solicitud_id = s.id and e.estado <> 'cancelada'
   order by (e.estado = 'pendiente') desc, e.numero desc limit 1;
  if v_estado = 'entregada' then
    perform privado.liberar_reservas(s.id, 'entregada');
  elsif v_estado <> 'en_compras' then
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

-- ---- Cambios puntuales en funciones que ya existen ----
do $cambio$
declare
  c     record;
  v_def text;
begin
  for c in
    select * from (values
      -- El historial no habla de aprobación.
      ('public.crear_solicitud_v2(uuid, uuid, uuid, uuid, uuid, boolean, text, jsonb)', $a$'Este tipo de pedido no necesita aprobación.'$a$, $b$null$b$),

      -- Rechaza o cancela también quien aprueba o entrega; pasar a compras no obliga a escribir.
      ('public.cambiar_estado_solicitud(uuid, text, text, integer)',
        $a$or (s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id))
    when 'cancelar'  then s.estado in ('nueva', 'en_compras', 'en_panol') and auth.uid() in (s.solicitante_id, s.para_usuario_id)$a$,
        $b$or (s.estado in ('en_panol', 'en_compras') and (privado.tiene_permiso('entregas.registrar', s.empresa_id)
                                                           or privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)))
    when 'cancelar'  then s.estado in ('nueva', 'en_compras', 'en_panol')
                       and (auth.uid() in (s.solicitante_id, s.para_usuario_id)
                            or privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
                            or privado.tiene_permiso('entregas.registrar', s.empresa_id))$b$),
      ('public.cambiar_estado_solicitud(uuid, text, text, integer)', $a$p_accion in ('rechazar', 'a_compras', 'comentar')$a$, $b$p_accion in ('rechazar', 'comentar')$b$),

      -- En mano: depósito automático y sin frenar por el saldo.
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)',
        $a$    p_deposito := null;
  end if;$a$,
        $b$    p_deposito := null;
  elsif p_deposito is null then
    p_deposito := privado.deposito_para(p_empresa, p_items);
  end if;$b$),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)',
        $a$  if coalesce(v_stock, false) and exists$a$, $b$  if p_deposito is not null and exists$b$),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)',
        $a$    if p_deposito is null then
      raise exception 'Elegí de qué depósito sale.' using errcode = '22023';
    end if;
$a$, $b$    -- Si el sistema no llega (falta cargar un ingreso), igual sale: el saldo queda en negativo (ADR 169).
$b$),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)',
        $a$      v_saldo := privado.saldo_stock(r.articulo_id, p_deposito);
      if r.cantidad > v_saldo then
        raise exception 'No hay stock suficiente de % en el depósito (hay %).',
          (select nombre from public.articulos where id = r.articulo_id), trim(to_char(v_saldo, 'FM9999999990.##'))
          using errcode = '22023';
      end if;
$a$, ''),
      ('public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb)', $a$  v_saldo   numeric;
$a$, ''),

      -- Para retirar: el aviso dice que ya está listo.
      ('public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer)', $a$'Tenés cosas para retirar'$a$, $b$'Tu pedido está listo para retirar'$b$),
      ('public.guardar_entrega_programada(uuid, uuid, uuid, uuid, text, jsonb, integer)',
        $a$format('Entrega %s en %s: %s.', v_numero, v_sitio, privado.resumen_items(privado.items_entrega(v_id)))$a$,
        $b$format('En %s: %s. Cuando lo tengas, firmalo.', v_sitio, privado.resumen_items(privado.items_entrega(v_id)))$b$),

      -- El técnico firma cuando la retira, sin esperar que el pañol la registre.
      ('public.confirmar_entrega(uuid, jsonb)',
        $a$  if e.modo <> 'en_mano' and e.dada_en is null then
    raise exception 'Todavía no te la dieron: retirala en el pañol.' using errcode = '22023';
  end if;
$a$, ''),
      ('public.entregas_para_confirmar(uuid)', $a$      and (e.modo = 'en_mano' or e.dada_en is not null)
$a$, ''),
      ('public.entregas_para_confirmar(uuid)', $a$      'tipo', 'articulos',$a$,
        $b$      'tipo', 'articulos',
      'retira_en', case when e.modo = 'retiro' and e.dada_en is null then (select x.nombre from public.sitios x where x.id = e.sitio_id) end,$b$),

      -- Lo que pasa con cada entrega también queda en el historial si el resto sigue en compras.
      ('privado.solicitud_sigue_entrega()', $a$if s.estado in ('en_panol', 'para_retirar', 'entregada') then$a$,
        $b$if s.estado in ('en_panol', 'en_compras', 'para_retirar', 'entregada') then$b$),

      -- Herramientas: también si estaba en compras.
      ('public.entregar_herramienta_solicitud(uuid, uuid, text, timestamptz, integer)', $a$if s.estado <> 'en_panol' then$a$, $b$if s.estado not in ('en_panol', 'en_compras') then$b$)
    ) as x (funcion, antes, ahora)
  loop
    v_def := pg_get_functiondef(c.funcion::regprocedure);
    if length(v_def) - length(replace(v_def, c.antes, '')) <> length(c.antes) then
      raise exception 'La función % no dice lo que se esperaba: %', c.funcion, c.antes;
    end if;
    execute replace(v_def, c.antes, c.ahora);
  end loop;
end;
$cambio$;

-- ---- Entregar un pedido (todo o una parte), en un toque ----
create or replace function public.entregar_solicitud(p_solicitud uuid, p_items jsonb, p_modo text, p_sitio uuid, p_deposito uuid, p_nota text, p_version integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  s         public.solicitudes;
  v_modo    text := coalesce(p_modo, 'en_mano');
  v_elegido jsonb;
  v_items   jsonb;
  v_entrega uuid;
  v_stock   boolean;
  v_cambio  boolean;
  v_falta   text;
  v_texto   text;
  r         record;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.tiene_permiso('entregas.registrar', s.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;
  if s.estado not in ('en_panol', 'en_compras', 'para_retirar') then
    raise exception 'Este pedido ya no se puede entregar.' using errcode = '22023';
  end if;
  if v_modo not in ('retiro', 'en_mano') then
    raise exception 'Elegí cómo se entrega.' using errcode = '22023';
  end if;
  if p_items is not null and jsonb_typeof(p_items) <> 'array' then
    raise exception 'Elegí qué se entrega.' using errcode = '22023';
  end if;

  -- Lo elegido, renglón por renglón (sin renglones repetidos ni de otro pedido).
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
           'item_id', c.item_id, 'articulo_id', c.articulo_id,
           'observaciones', (select i.observaciones from public.solicitud_items i where i.id = c.item_id),
           'falta', c.falta, 'unidad', c.unidad,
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
  if v_stock and p_deposito is not null
     and not exists (select 1 from public.depositos d where d.id = p_deposito and d.empresa_id = s.empresa_id and d.activo) then
    raise exception 'Elegí un depósito activo de la empresa.' using errcode = '22023';
  end if;
  p_deposito := case when v_stock then coalesce(p_deposito, privado.deposito_para(s.empresa_id, v_elegido)) end;

  select jsonb_agg(jsonb_build_object(
           'articulo_id', x ->> 'articulo_id',
           'descripcion', x ->> 'descripcion', 'observaciones', x ->> 'observaciones',
           'categoria', case s.categoria when 'compra' then 'otro' else s.categoria::text end,
           'cantidad', (x ->> 'cantidad')::numeric))
    into v_items
  from jsonb_array_elements(v_elegido) x;

  if v_modo = 'en_mano' then
    -- Sale del depósito en el momento, alcance o no el saldo del sistema.
    v_entrega := public.registrar_entrega_en_mano(s.empresa_id, s.para_usuario_id, p_deposito,
      coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
  else
    -- Sin elegir: donde está el depósito del que sale; si no, el primer pañol o depósito.
    if p_sitio is null then
      select x.id into p_sitio from public.sitios x
       where x.empresa_id = s.empresa_id and x.activo
       order by (x.id = (select d.sitio_id from public.depositos d where d.id = p_deposito)) desc nulls last,
                ('panol' = any (x.tipos::text[])) desc, ('deposito' = any (x.tipos::text[])) desc, x.nombre
       limit 1;
    end if;
    if p_sitio is null then
      raise exception 'Elegí dónde retira.' using errcode = '22023';
    end if;
    v_entrega := public.guardar_entrega_programada(s.empresa_id, null, s.para_usuario_id, p_sitio,
      coalesce(nullif(trim(coalesce(p_nota, '')), ''), privado.codigo_solicitud(s.numero)), v_items);
  end if;

  insert into public.solicitud_entregas (empresa_id, solicitud_id, item_id, entrega_id, cantidad, deposito_id)
  select s.empresa_id, s.id, (x ->> 'item_id')::uuid, v_entrega, (x ->> 'cantidad')::numeric,
         case when v_modo = 'retiro' and (x ->> 'articulo_id') is not null then p_deposito end
  from jsonb_array_elements(v_elegido) x;

  v_cambio := privado.recalcular_solicitud(p_solicitud, p_version);
  select * into s from public.solicitudes where id = p_solicitud;

  select privado.texto_cantidades(jsonb_agg(jsonb_build_object('descripcion', c.descripcion, 'cantidad', c.falta, 'unidad', c.unidad)
                                            order by c.orden))
    into v_falta from privado.cantidades_solicitud(s.id) c where c.falta > 0;
  v_texto := case when v_modo = 'en_mano' then 'Entregado: ' else 'Listo para retirar: ' end || privado.texto_cantidades(v_elegido) || '.'
             || coalesce(' Falta: ' || v_falta || '.', '')
             || coalesce(' ' || nullif(trim(coalesce(p_nota, '')), ''), '');
  perform privado.historial_solicitud(s, left(v_texto, 500));
  if v_cambio then
    perform privado.avisos_solicitud(s, null);
  elsif s.solicitante_id <> s.para_usuario_id and s.solicitante_id is distinct from auth.uid() then
    -- Entrega parcial: quien lo recibe ya tiene el aviso de la entrega; a quien lo pidió por él se le cuenta qué falta.
    perform privado.notificar(s.empresa_id, s.solicitante_id, 'solicitud.estado',
      'Entregaron una parte del pedido ' || privado.codigo_solicitud(s.numero), left(v_texto, 300),
      '/admin/solicitudes/' || s.id, 'solicitudes', s.id);
  end if;
  return v_entrega;
end;
$$;

-- ---- La lista única: pedidos y entregas sin pedido ----
create function public.pedidos(p_empresa uuid, p_cerrados boolean default false)
returns jsonb language sql stable security definer set search_path = '' as $$
  with permisos as (
    select privado.tiene_permiso('entregas.registrar', p_empresa) as entrega,
           (select e.usa_stock from public.empresas e where e.id = p_empresa)
             and (privado.tiene_permiso('stock.ver', p_empresa) or privado.tiene_permiso('entregas.registrar', p_empresa)) as stock
  ), sol as (
    select s.*
    from public.solicitudes s
    where s.empresa_id = p_empresa
      and (s.estado in ('entregada', 'rechazada', 'cancelada')) = p_cerrados
      and privado.puede_ver_solicitud(s.id)
    order by s.numero desc
    limit case when p_cerrados then 300 else 1000 end
  ), ent as (
    select e.*
    from public.entregas_programadas e
    where e.empresa_id = p_empresa
      and (e.estado <> 'pendiente') = p_cerrados
      and (privado.tiene_permiso('entregas.ver', p_empresa, null, e.tecnico_id) or (select entrega from permisos))
      and not exists (select 1 from public.solicitud_entregas l where l.entrega_id = e.id)
      and not exists (select 1 from public.solicitudes s where s.entrega_id = e.id)
    order by e.numero desc
    limit case when p_cerrados then 300 else 1000 end
  )
  select coalesce(jsonb_agg(x order by x ->> 'creado_en' desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'clase', 'pedido', 'id', s.id, 'numero', s.numero, 'estado', s.estado, 'version', s.version,
      'categoria', s.categoria, 'tipo', t.nombre, 'urgente', s.urgente, 'motivo', s.motivo, 'creado_en', s.creado_en,
      'solicitante_id', s.solicitante_id, 'para_id', s.para_usuario_id, 'para', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre'),
      'local', l.nombre,
      'puedo_aprobar', s.estado = 'nueva' and public.puedo_aprobar_solicitud(s.id),
      'items', (select jsonb_agg(jsonb_build_object(
                  'id', c.item_id, 'articulo_id', c.articulo_id, 'descripcion', c.descripcion, 'unidad', c.unidad, 'talle', c.talle,
                  'observaciones', i.observaciones, 'foto_id', a.foto_archivo_id,
                  'cantidad', c.cantidad, 'entregada', c.entregada, 'en_camino', c.en_camino,
                  -- Lo que dice el sistema que hay (sin contar las cajas de los técnicos).
                  'stock', case when not p_cerrados and c.articulo_id is not null and (select stock from permisos) then
                    (select coalesce(sum(m.cantidad), 0) from public.stock_movimientos m
                       join public.depositos d on d.id = m.deposito_id and d.activo and d.tipo <> 'movil_tecnico'
                      where m.articulo_id = c.articulo_id) end) order by c.orden)
                from privado.cantidades_solicitud(s.id) c
                join public.solicitud_items i on i.id = c.item_id
                left join public.articulos a on a.id = c.articulo_id),
      'pendientes', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'version', e.version, 'modo', e.modo, 'dada', e.dada_en is not null,
                              'sitio', si.nombre, 'creado_en', coalesce(e.dada_en, e.creado_en)) order by e.numero), '[]'::jsonb)
                     from public.entregas_programadas e left join public.sitios si on si.id = e.sitio_id
                     where e.estado = 'pendiente'
                       and exists (select 1 from public.solicitud_entregas le where le.solicitud_id = s.id and le.entrega_id = e.id))) as x
    from sol s
    left join public.usuarios u on u.id = s.para_usuario_id
    left join public.locales l on l.id = s.local_id
    left join public.tipos_solicitud t on t.id = s.tipo_id
    union all
    select jsonb_build_object(
      'clase', 'entrega', 'id', e.id, 'numero', e.numero,
      'estado', case e.estado when 'pendiente' then 'para_retirar' when 'entregada' then 'entregada' else 'cancelada' end,
      'version', e.version, 'categoria', null, 'tipo', null, 'urgente', false, 'motivo', e.nota, 'creado_en', e.creado_en,
      'solicitante_id', null, 'para_id', e.tecnico_id, 'para', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre'),
      'local', null, 'puedo_aprobar', false,
      'items', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', i.id, 'articulo_id', i.articulo_id, 'descripcion', coalesce(a.nombre, i.descripcion), 'unidad', coalesce(a.unidad, 'u'),
                  'talle', null, 'observaciones', i.observaciones, 'foto_id', a.foto_archivo_id, 'cantidad', i.cantidad,
                  'entregada', case when e.estado = 'entregada' then i.cantidad else 0 end,
                  'en_camino', case when e.estado = 'pendiente' then i.cantidad else 0 end, 'stock', null) order by i.orden), '[]'::jsonb)
                from public.entregas_programadas_items i left join public.articulos a on a.id = i.articulo_id where i.entrega_id = e.id),
      'pendientes', case when e.estado = 'pendiente' then jsonb_build_array(jsonb_build_object('id', e.id, 'version', e.version, 'modo', e.modo,
                              'dada', e.dada_en is not null, 'sitio', si.nombre, 'creado_en', coalesce(e.dada_en, e.creado_en))) else '[]'::jsonb end)
    from ent e
    left join public.usuarios u on u.id = e.tecnico_id
    left join public.sitios si on si.id = e.sitio_id
  ) t;
$$;
revoke all on function public.pedidos(uuid, boolean) from public, anon;
grant execute on function public.pedidos(uuid, boolean) to authenticated;

-- ---- Los que esperaban autorización pasan a su sector ----
do $pasar$
declare
  s public.solicitudes;
  d record;
begin
  for s in select * from public.solicitudes where estado = 'nueva' loop
    select * into d from privado.destino_solicitud(s.id);
    perform privado.mover_solicitud(s.id, d.estado, d.area_id, 'Los pedidos ya no esperan autorización.', s.version);
  end loop;
end;
$pasar$;
