-- =====================================================================================
-- Herramientas: dónde se guarda (ADR 037).
-- · Dar de alta una herramienta no es entregarla: al crearla se elige dónde se guarda (pañol, depósito o
--   taller = un depósito que no sea la caja de un técnico). Asignación o préstamo se elige al entregar.
-- · herramientas.deposito_id: su lugar cuando nadie la tiene. Al devolverla vuelve ahí.
-- · public.mover_herramienta: cambia el lugar (solo si nadie la tiene) y queda en el historial ('traslado').
-- · herramienta_movimientos.deposito_id: el lugar de la herramienta en cada movimiento.
-- =====================================================================================

alter table public.herramientas add column deposito_id uuid references public.depositos (id);
alter table public.herramienta_movimientos add column deposito_id uuid references public.depositos (id);

alter table public.herramienta_movimientos drop constraint herramienta_movimientos_tipo_check;
alter table public.herramienta_movimientos add constraint herramienta_movimientos_tipo_check
  check (tipo in ('entrega', 'devolucion', 'extension', 'estado', 'traslado'));

-- El lugar tiene que ser un depósito activo de la empresa y no la caja o camioneta de un técnico.
create or replace function privado.validar_lugar_herramienta()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.deposito_id is not null and (tg_op = 'INSERT' or new.deposito_id is distinct from old.deposito_id)
     and not exists (select 1 from public.depositos d
                     where d.id = new.deposito_id and d.empresa_id = new.empresa_id and d.activo and d.tipo <> 'movil_tecnico') then
    raise exception 'Elegí un pañol, depósito o taller activo de la empresa.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger validar_lugar before insert or update on public.herramientas for each row execute function privado.validar_lugar_herramienta();

-- Cada movimiento guarda dónde estaba guardada la herramienta (si no lo trae).
create or replace function privado.lugar_movimiento_herramienta()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.deposito_id is null then
    select h.deposito_id into new.deposito_id from public.herramientas h where h.id = new.herramienta_id;
  end if;
  return new;
end;
$$;
create trigger lugar before insert on public.herramienta_movimientos for each row execute function privado.lugar_movimiento_herramienta();

-- Al crear se elige el lugar; después se cambia solo con mover_herramienta (queda en el historial).
grant insert (deposito_id) on public.herramientas to authenticated;

create or replace function public.mover_herramienta(p_herramienta uuid, p_deposito uuid, p_comentario text, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  h public.herramientas;
begin
  select * into h from public.herramientas where id = p_herramienta for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', h.empresa_id) then
    raise exception 'No tenés permiso para cambiar herramientas.' using errcode = '42501';
  end if;
  if h.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if h.estado in ('asignada', 'prestada') then
    raise exception 'Primero registrá la devolución.' using errcode = '22023';
  end if;
  if p_deposito is null or p_deposito is not distinct from h.deposito_id then
    raise exception 'Elegí otro lugar.' using errcode = '22023';
  end if;
  update public.herramientas set deposito_id = p_deposito, version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, null, 'traslado', null, null, null, false, p_comentario, null);
end;
$$;

revoke all on function public.mover_herramienta(uuid, uuid, text, integer) from public, anon;
grant execute on function public.mover_herramienta(uuid, uuid, text, integer) to authenticated;
revoke all on function privado.validar_lugar_herramienta() from public, anon, authenticated;
revoke all on function privado.lugar_movimiento_herramienta() from public, anon, authenticated;
