-- =====================================================================================
-- Fase 6 (primera parte) – Stock: artículos, depósitos y movimientos (doc 05 §7, ADR 025).
-- · articulos y depositos: catálogos editables de la empresa.
-- · stock_movimientos (evidencia inmutable): ingreso, egreso, ajuste por recuento y transferencias
--   (dos movimientos con el mismo grupo). Solo se escriben con public.mover_stock().
-- · stock_saldos (vista con security_invoker): saldo por artículo y depósito = suma de movimientos.
-- Pendiente: reservas, consumo en OT, herramientas individuales, EPP y entregas con firma.
-- =====================================================================================

create type public.categoria_articulo as enum ('repuesto', 'insumo', 'herramienta', 'epp', 'ropa', 'otro');
create type public.tipo_deposito as enum ('central', 'secundario', 'movil_tecnico');
create type public.tipo_movimiento_stock as enum ('ingreso', 'egreso', 'ajuste', 'transferencia_salida', 'transferencia_entrada');

create table public.articulos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  codigo          text not null check (codigo ~ '^[A-Za-z0-9._-]{1,30}$'),
  nombre          text not null check (length(trim(nombre)) between 1 and 120),
  categoria       public.categoria_articulo not null default 'repuesto',
  unidad          text not null default 'u' check (length(trim(unidad)) between 1 and 12),
  marca           text check (marca is null or length(marca) <= 60),
  descripcion     text check (descripcion is null or length(descripcion) <= 1000),
  stock_minimo    numeric(12, 2) not null default 0 check (stock_minimo >= 0),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, codigo)
);

create table public.depositos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 80),
  tipo            public.tipo_deposito not null default 'central',
  tecnico_id      uuid references public.usuarios (id),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, nombre),
  -- El depósito móvil (caja o camioneta) es de un técnico; los otros no.
  check ((tipo = 'movil_tecnico') = (tecnico_id is not null))
);

create table public.stock_movimientos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  articulo_id     uuid not null references public.articulos (id),
  deposito_id     uuid not null references public.depositos (id),
  tipo            public.tipo_movimiento_stock not null,
  -- Con signo: suma al saldo (ingreso, transferencia de entrada, ajuste hacia arriba) o resta.
  cantidad        numeric(12, 2) not null check (cantidad <> 0),
  motivo          text check (motivo is null or length(motivo) <= 300),
  ot_id           uuid references public.ordenes_trabajo (id),
  grupo_id        uuid not null,
  registrado_por  uuid not null references public.usuarios (id),
  creado_en       timestamptz not null default now(),
  check (case tipo when 'ingreso' then cantidad > 0 when 'transferencia_entrada' then cantidad > 0
                   when 'egreso' then cantidad < 0 when 'transferencia_salida' then cantidad < 0 else true end)
);
create index stock_mov_saldo_idx on public.stock_movimientos (empresa_id, articulo_id, deposito_id);
create index stock_mov_fecha_idx on public.stock_movimientos (empresa_id, creado_en desc);

create view public.stock_saldos with (security_invoker = true) as
  select m.empresa_id, m.articulo_id, m.deposito_id, sum(m.cantidad)::numeric(12, 2) as cantidad
  from public.stock_movimientos m
  group by m.empresa_id, m.articulo_id, m.deposito_id;

-- El técnico del depósito móvil tiene que ser de la empresa.
create or replace function privado.validar_deposito()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un depósito no se puede cambiar.' using errcode = '42501';
  end if;
  if new.tecnico_id is not null and not exists (
       select 1 from public.membresias m where m.usuario_id = new.tecnico_id and m.empresa_id = new.empresa_id) then
    raise exception 'El técnico no es de la empresa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function privado.validar_articulo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un artículo no se puede cambiar.' using errcode = '42501';
  end if;
  new.codigo := upper(new.codigo);
  return new;
end;
$$;

-- Saldo actual (para validar egresos; se llama con el candado tomado).
create or replace function privado.saldo_stock(p_articulo uuid, p_deposito uuid)
returns numeric
language sql stable security definer
set search_path = ''
as $$
  select coalesce(sum(cantidad), 0) from public.stock_movimientos where articulo_id = p_articulo and deposito_id = p_deposito;
$$;

/*
 * Registra un movimiento. p_tipo: 'ingreso' | 'egreso' | 'ajuste' | 'transferencia'.
 * · ingreso / egreso / transferencia: p_cantidad > 0 es cuánto entra, sale o se pasa a p_destino.
 * · ajuste (recuento): p_cantidad es lo que se contó; se registra la diferencia. Motivo obligatorio.
 * Devuelve el grupo de movimientos (null si el ajuste no cambió nada).
 */
create or replace function public.mover_stock(
  p_empresa  uuid,
  p_tipo     text,
  p_articulo uuid,
  p_deposito uuid,
  p_cantidad numeric,
  p_destino  uuid default null,
  p_motivo   text default null,
  p_ot       uuid default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_grupo  uuid := gen_random_uuid();
  v_saldo  numeric;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  if p_tipo not in ('ingreso', 'egreso', 'ajuste', 'transferencia') then
    raise exception 'Tipo de movimiento desconocido.' using errcode = '22023';
  end if;
  if not privado.tiene_permiso(case p_tipo when 'ajuste' then 'stock.ajustar' else 'stock.mover' end, p_empresa) then
    raise exception 'No tenés permiso para mover stock.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.articulos where id = p_articulo and empresa_id = p_empresa and activo) then
    raise exception 'Elegí un artículo activo de la empresa.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.depositos where id = p_deposito and empresa_id = p_empresa and activo) then
    raise exception 'Elegí un depósito activo de la empresa.' using errcode = '22023';
  end if;
  if p_cantidad is null or p_cantidad < 0 or (p_tipo <> 'ajuste' and p_cantidad = 0) or p_cantidad > 9999999 then
    raise exception 'La cantidad tiene que ser mayor que cero.' using errcode = '22023';
  end if;
  if p_cantidad <> round(p_cantidad, 2) then
    raise exception 'Usá hasta dos decimales.' using errcode = '22023';
  end if;
  if p_tipo = 'transferencia' and (p_destino is null or p_destino = p_deposito or not exists (
       select 1 from public.depositos where id = p_destino and empresa_id = p_empresa and activo)) then
    raise exception 'Elegí otro depósito activo como destino.' using errcode = '22023';
  end if;
  if p_tipo = 'ajuste' and v_motivo is null then
    raise exception 'Contá el motivo del ajuste.' using errcode = '22023';
  end if;
  if p_ot is not null and not exists (select 1 from public.ordenes_trabajo where id = p_ot and empresa_id = p_empresa) then
    raise exception 'La OT no es de la empresa.' using errcode = '22023';
  end if;

  -- Un movimiento a la vez por artículo y depósito: el saldo no puede quedar negativo por dos egresos juntos.
  perform pg_advisory_xact_lock(hashtextextended(p_articulo::text || p_deposito::text, 0));
  v_saldo := privado.saldo_stock(p_articulo, p_deposito);

  if p_tipo in ('egreso', 'transferencia') and p_cantidad > v_saldo then
    raise exception 'No hay stock suficiente en el depósito (hay %).', trim(to_char(v_saldo, 'FM9999999990.##'))
      using errcode = '22023';
  end if;

  if p_tipo = 'ingreso' then
    insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, ot_id, grupo_id, registrado_por)
    values (p_empresa, p_articulo, p_deposito, 'ingreso', p_cantidad, v_motivo, p_ot, v_grupo, auth.uid());
  elsif p_tipo = 'egreso' then
    insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, ot_id, grupo_id, registrado_por)
    values (p_empresa, p_articulo, p_deposito, 'egreso', -p_cantidad, v_motivo, p_ot, v_grupo, auth.uid());
  elsif p_tipo = 'transferencia' then
    perform pg_advisory_xact_lock(hashtextextended(p_articulo::text || p_destino::text, 0));
    insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, ot_id, grupo_id, registrado_por)
    values (p_empresa, p_articulo, p_deposito, 'transferencia_salida', -p_cantidad, v_motivo, p_ot, v_grupo, auth.uid()),
           (p_empresa, p_articulo, p_destino, 'transferencia_entrada', p_cantidad, v_motivo, p_ot, v_grupo, auth.uid());
  else
    if p_cantidad = v_saldo then
      return null;
    end if;
    insert into public.stock_movimientos (empresa_id, articulo_id, deposito_id, tipo, cantidad, motivo, grupo_id, registrado_por)
    values (p_empresa, p_articulo, p_deposito, 'ajuste', p_cantidad - v_saldo, v_motivo, v_grupo, auth.uid());
  end if;

  perform privado.emitir_evento('stock.movimiento', 'stock_movimientos', v_grupo, p_empresa,
    jsonb_build_object('tipo', p_tipo, 'articulo_id', p_articulo, 'deposito_id', p_deposito, 'cantidad', p_cantidad));
  return v_grupo;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers, RLS y permisos
-- -------------------------------------------------------------------------------------

create trigger antes_de_guardar before insert or update on public.articulos for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.articulos for each row execute function privado.validar_articulo();
create trigger auditar after insert or update or delete on public.articulos for each row execute function privado.auditar();
create trigger antes_de_guardar before insert or update on public.depositos for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.depositos for each row execute function privado.validar_deposito();
create trigger auditar after insert or update or delete on public.depositos for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.stock_movimientos for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.stock_movimientos for each row execute function privado.auditar();

alter table public.articulos enable row level security;
alter table public.depositos enable row level security;
alter table public.stock_movimientos enable row level security;

create policy articulos_ver on public.articulos for select to authenticated
  using (privado.tiene_permiso('stock.ver', empresa_id) or privado.tiene_permiso('articulos.administrar', empresa_id));
create policy articulos_crear on public.articulos for insert to authenticated
  with check (privado.tiene_permiso('articulos.administrar', empresa_id));
create policy articulos_editar on public.articulos for update to authenticated
  using (privado.tiene_permiso('articulos.administrar', empresa_id))
  with check (privado.tiene_permiso('articulos.administrar', empresa_id));

create policy depositos_ver on public.depositos for select to authenticated
  using (privado.tiene_permiso('stock.ver', empresa_id) or privado.tiene_permiso('articulos.administrar', empresa_id));
create policy depositos_crear on public.depositos for insert to authenticated
  with check (privado.tiene_permiso('articulos.administrar', empresa_id));
create policy depositos_editar on public.depositos for update to authenticated
  using (privado.tiene_permiso('articulos.administrar', empresa_id))
  with check (privado.tiene_permiso('articulos.administrar', empresa_id));

create policy stock_movimientos_ver on public.stock_movimientos for select to authenticated
  using (privado.tiene_permiso('stock.ver', empresa_id));

revoke all on public.articulos, public.depositos, public.stock_movimientos, public.stock_saldos from anon, authenticated;
grant select on public.articulos, public.depositos, public.stock_movimientos, public.stock_saldos to authenticated;
grant insert (empresa_id, codigo, nombre, categoria, unidad, marca, descripcion, stock_minimo, activo) on public.articulos to authenticated;
grant update (codigo, nombre, categoria, unidad, marca, descripcion, stock_minimo, activo, version) on public.articulos to authenticated;
grant insert (empresa_id, nombre, tipo, tecnico_id, activo) on public.depositos to authenticated;
grant update (nombre, tipo, tecnico_id, activo, version) on public.depositos to authenticated;

revoke all on function public.mover_stock(uuid, text, uuid, uuid, numeric, uuid, text, uuid) from public, anon;
grant execute on function public.mover_stock(uuid, text, uuid, uuid, numeric, uuid, text, uuid) to authenticated;
revoke all on function privado.saldo_stock(uuid, uuid) from public;
revoke all on function privado.validar_deposito() from public;
