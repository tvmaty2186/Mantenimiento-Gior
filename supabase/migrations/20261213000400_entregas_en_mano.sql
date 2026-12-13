-- =====================================================================================
-- Entregas en mano con confirmación del técnico y control de stock opcional (ADR 083)
--
-- · empresas.usa_stock: si la empresa todavía no lleva el stock, se entregan artículos igual (sin cantidades).
-- · entregas_programadas.modo:
--     'retiro'  → como hasta ahora: el técnico retira en un sitio y firma en la pantalla del pañol.
--     'en_mano' → quien entrega registra que le dio las cosas; al técnico le llega "Juan Pérez te entregó: …",
--                 toca Confirmar, firma y queda el registro (public.confirmar_entrega). Si no lo recibió, lo dice
--                 (public.rechazar_entrega) y la entrega se cancela.
-- · Con usa_stock, una entrega en mano descuenta del depósito elegido al registrarla; si se cancela o el técnico
--   dice que no la recibió, el stock vuelve (movimientos de stock, solo INSERT).
-- =====================================================================================

alter table public.empresas add column usa_stock boolean not null default false;
-- Las empresas que ya cargaron movimientos de stock lo siguen usando.
update public.empresas e set usa_stock = exists (select 1 from public.stock_movimientos m where m.empresa_id = e.id);

alter table public.entregas_programadas
  add column modo text not null default 'retiro' check (modo in ('retiro', 'en_mano')),
  add column deposito_id uuid references public.depositos (id),
  alter column sitio_id drop not null;
alter table public.entregas_programadas
  add constraint entregas_prog_sitio_retiro check (modo = 'en_mano' or sitio_id is not null);

-- Igual que antes, pero el sitio solo se pide para retirar.
create or replace function privado.validar_entrega_programada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.empresa_id is distinct from old.empresa_id or new.numero is distinct from old.numero
       or new.modo is distinct from old.modo or new.deposito_id is distinct from old.deposito_id then
      raise exception 'La empresa, el número o la forma de una entrega no se pueden cambiar.' using errcode = '42501';
    end if;
    if old.estado <> 'pendiente' then
      raise exception 'La entrega ya está cerrada.' using errcode = '22023';
    end if;
  end if;
  if not exists (select 1 from public.membresias m where m.usuario_id = new.tecnico_id and m.empresa_id = new.empresa_id and m.activo) then
    raise exception 'El técnico no es de la empresa.' using errcode = '23514';
  end if;
  if new.sitio_id is not null
     and not exists (select 1 from public.sitios s where s.id = new.sitio_id and s.empresa_id = new.empresa_id and s.activo) then
    raise exception 'Elegí un sitio activo de la empresa.' using errcode = '23514';
  end if;
  if new.modo = 'retiro' and new.sitio_id is null then
    raise exception 'Elegí dónde retira.' using errcode = '23514';
  end if;
  if new.deposito_id is not null
     and not exists (select 1 from public.depositos d where d.id = new.deposito_id and d.empresa_id = new.empresa_id) then
    raise exception 'El depósito no es de la empresa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Devuelve al depósito lo que salió con una entrega en mano (al cancelarla o si el técnico no la recibió).
create or replace function privado.devolver_stock_entrega(e public.entregas_programadas, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if e.deposito_id is null then
    return;
  end if;
  insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, grupo_id, registrado_por)
  select e.empresa_id, m.articulo_id, m.deposito_id, 'ingreso', -m.cantidad, left(p_motivo, 300), e.id, coalesce(auth.uid(), e.creado_por)
  from public.stock_movimientos m
  where m.grupo_id = e.id and m.tipo = 'egreso';
end;
$$;

/*
 * Registra una entrega en mano: quien entrega dice qué le dio a qué técnico. Le avisa al técnico para que
 * confirme y firme. p_items como en guardar_entrega_programada.
 * Si la empresa usa el stock y hay artículos del catálogo, p_deposito es obligatorio y se descuenta de ahí.
 */
create or replace function public.registrar_entrega_en_mano(
  p_empresa uuid, p_tecnico uuid, p_deposito uuid, p_nota text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_numero  bigint;
  v_item    jsonb;
  v_orden   smallint := 0;
  v_stock   boolean;
  v_quien   text;
  v_tecnico text;
  v_saldo   numeric;
  r         record;
begin
  if not privado.tiene_permiso('entregas.registrar', p_empresa) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Cargá entre 1 y 50 cosas para entregar.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.membresias m join public.rol_permisos rp on rp.rol_id = m.rol_id
                 join public.usuarios u on u.id = m.usuario_id and u.activo
                 where m.usuario_id = p_tecnico and m.empresa_id = p_empresa and m.activo
                   and rp.permiso_codigo = 'ordenes.ejecutar') then
    raise exception 'Elegí un técnico de la empresa.' using errcode = '22023';
  end if;
  select usa_stock into v_stock from public.empresas where id = p_empresa;
  if not coalesce(v_stock, false) then
    p_deposito := null;
  end if;

  v_numero := privado.siguiente_numero(p_empresa, 'entrega');
  insert into public.entregas_programadas (empresa_id, numero, tecnico_id, sitio_id, nota, modo, deposito_id)
  values (p_empresa, v_numero, p_tecnico, null, nullif(left(trim(coalesce(p_nota, '')), 500), ''), 'en_mano', p_deposito)
  returning id into v_id;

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
    insert into public.entregas_programadas_items (empresa_id, entrega_id, orden, articulo_id, descripcion, categoria, cantidad)
    values (p_empresa, v_id, v_orden, (v_item ->> 'articulo_id')::uuid,
            case when (v_item ->> 'articulo_id') is null then left(trim(v_item ->> 'descripcion'), 120) end,
            coalesce((v_item ->> 'categoria')::public.categoria_articulo, 'otro'),
            round((v_item ->> 'cantidad')::numeric, 2));
    v_orden := v_orden + 1;
  end loop;

  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'el técnico') into v_tecnico from public.usuarios where id = p_tecnico;

  -- Stock: sale del depósito elegido (un artículo a la vez, con candado, como mover_stock).
  if coalesce(v_stock, false) and exists (select 1 from public.entregas_programadas_items where entrega_id = v_id and articulo_id is not null) then
    if p_deposito is null then
      raise exception 'Elegí de qué depósito sale.' using errcode = '22023';
    end if;
    for r in select articulo_id, sum(cantidad) as cantidad from public.entregas_programadas_items
             where entrega_id = v_id and articulo_id is not null group by articulo_id loop
      perform pg_advisory_xact_lock(hashtextextended(r.articulo_id::text || p_deposito::text, 0));
      v_saldo := privado.saldo_stock(r.articulo_id, p_deposito);
      if r.cantidad > v_saldo then
        raise exception 'No hay stock suficiente de % en el depósito (hay %).',
          (select nombre from public.articulos where id = r.articulo_id), trim(to_char(v_saldo, 'FM9999999990.##'))
          using errcode = '22023';
      end if;
      insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, grupo_id, registrado_por)
      values (p_empresa, r.articulo_id, p_deposito, 'egreso', -r.cantidad,
              format('Entrega %s a %s', v_numero, v_tecnico), v_id, auth.uid());
    end loop;
  end if;

  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'El pañol') into v_quien from public.usuarios where id = auth.uid();
  perform privado.notificar(p_empresa, p_tecnico, 'entrega.para_confirmar',
    v_quien || ' te entregó: ' || privado.resumen_items(privado.items_entrega(v_id)),
    'Confirmá que lo recibiste y firmá.',
    '/admin/entregas/' || v_id, 'entregas_programadas', v_id);
  perform privado.emitir_evento('entrega.en_mano', 'entregas_programadas', v_id, p_empresa,
    jsonb_build_object('tecnico_id', p_tecnico, 'deposito_id', p_deposito));
  return v_id;
end;
$$;

-- Firma del técnico (o de quien recibe) sobre una entrega: constancia inmutable con huella.
create or replace function privado.registrar_recepcion(
  e public.entregas_programadas, p_nombre text, p_firma jsonb, p_firma_escrita boolean, p_entregado_por uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id    uuid := gen_random_uuid();
  v_items jsonb := privado.items_entrega(e.id);
begin
  insert into public.entrega_recepciones (id, empresa_id, entrega_id, tecnico_id, nombre_recibe, firma, firma_escrita,
    items, entregado_por, hash_contenido)
  values (v_id, e.empresa_id, e.id, e.tecnico_id, p_nombre,
    case when p_firma_escrita then null else p_firma end, p_firma_escrita,
    v_items, p_entregado_por,
    encode(sha256(convert_to(concat_ws('|', v_id, e.id, e.tecnico_id, p_nombre, p_firma::text, p_firma_escrita, v_items::text, p_entregado_por), 'UTF8')), 'hex'));
  update public.entregas_programadas set estado = 'entregada', entregada_en = now(), version = e.version where id = e.id;
  perform privado.emitir_evento('entrega.recibida', 'entregas_programadas', e.id, e.empresa_id,
    jsonb_build_object('tecnico_id', e.tecnico_id, 'recepcion_id', v_id));
  return v_id;
end;
$$;

-- El técnico confirma una entrega en mano con su firma (desde la app o el panel). Solo el técnico de la entrega.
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
  if not found or e.tecnico_id is distinct from auth.uid() or not privado.es_miembro(e.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if e.modo <> 'en_mano' then
    raise exception 'Esta entrega se firma en el pañol al retirarla.' using errcode = '22023';
  end if;
  if e.estado <> 'pendiente' then
    raise exception 'La entrega ya está cerrada.' using errcode = '22023';
  end if;
  if not privado.firma_valida(p_firma) then
    raise exception 'Falta tu firma.' using errcode = '22023';
  end if;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Técnico') into v_nombre from public.usuarios where id = auth.uid();
  return privado.registrar_recepcion(e, left(v_nombre, 120), p_firma, false, coalesce(e.creado_por, auth.uid()));
end;
$$;

-- El técnico avisa que no recibió una entrega en mano: se cancela, vuelve el stock y se avisa a quien la registró.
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
  if not found or e.tecnico_id is distinct from auth.uid() or not privado.es_miembro(e.empresa_id) then
    raise exception 'Esta entrega no es para vos.' using errcode = '42501';
  end if;
  if e.modo <> 'en_mano' or e.estado <> 'pendiente' then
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
  perform privado.notificar(e.empresa_id, e.creado_por, 'entrega.rechazada',
    v_tec || ' no recibió la entrega ' || e.numero, v_motivo,
    '/admin/entregas/' || e.id, 'entregas_programadas', e.id);
end;
$$;

-- Cancelar desde el pañol: si era en mano con stock, el stock vuelve.
create or replace function public.cancelar_entrega_programada(p_entrega uuid, p_motivo text, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  e public.entregas_programadas;
begin
  select * into e from public.entregas_programadas where id = p_entrega for update;
  if not found or not privado.tiene_permiso('entregas.registrar', e.empresa_id) then
    raise exception 'No tenés permiso para registrar entregas.' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_motivo, '')), '') is null then
    raise exception 'Contá el motivo.' using errcode = '22023';
  end if;
  update public.entregas_programadas
     set estado = 'cancelada', motivo_cancelacion = left(trim(p_motivo), 300), version = p_version
   where id = e.id;
  perform privado.devolver_stock_entrega(e, format('Entrega %s cancelada', e.numero));
  perform privado.notificar(e.empresa_id, e.tecnico_id, 'entrega.cancelada', 'Se canceló una entrega',
    format('Entrega %s: %s', e.numero, left(trim(p_motivo), 200)), '/admin/entregas/' || e.id, 'entregas_programadas', e.id);
end;
$$;

-- Una entrega en mano no se edita (ya se dio y quizás descontó stock): se cancela y se carga de nuevo.
create or replace function privado.impedir_editar_en_mano()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.modo = 'en_mano' and new.estado = old.estado
     and (new.tecnico_id is distinct from old.tecnico_id or new.nota is distinct from old.nota or new.sitio_id is distinct from old.sitio_id) then
    raise exception 'Una entrega en mano no se modifica: cancelala y cargala de nuevo.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger impedir_editar_en_mano before update on public.entregas_programadas
  for each row execute function privado.impedir_editar_en_mano();

revoke all on function public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.registrar_entrega_en_mano(uuid, uuid, uuid, text, jsonb) to authenticated;
revoke all on function public.confirmar_entrega(uuid, jsonb) from public, anon;
grant execute on function public.confirmar_entrega(uuid, jsonb) to authenticated;
revoke all on function public.rechazar_entrega(uuid, text) from public, anon;
grant execute on function public.rechazar_entrega(uuid, text) to authenticated;
revoke all on function privado.registrar_recepcion(public.entregas_programadas, text, jsonb, boolean, uuid) from public;
revoke all on function privado.devolver_stock_entrega(public.entregas_programadas, text) from public;
revoke all on function privado.impedir_editar_en_mano() from public;

-- Lo que la app del técnico muestra para confirmar: quién se lo dio y qué (el técnico no ve artículos ni usuarios).
create or replace function public.entregas_para_confirmar(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x->>'creado_en' desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', e.id,
      'numero', e.numero,
      'nota', e.nota,
      'creado_en', e.creado_en,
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
    left join public.usuarios u on u.id = e.creado_por
    where e.empresa_id = p_empresa
      and e.tecnico_id = auth.uid()
      and e.modo = 'en_mano'
      and e.estado = 'pendiente'
      and privado.es_miembro(p_empresa)
  ) t;
$$;
revoke all on function public.entregas_para_confirmar(uuid) from public, anon;
grant execute on function public.entregas_para_confirmar(uuid) to authenticated;
