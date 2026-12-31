-- =====================================================================================
-- ADR 193 – El técnico pide más días para una herramienta prestada, desde la app.
-- · El pedido queda en la asignación (pide_hasta, pide_motivo, pide_en), que ya tiene RLS y auditoría.
-- · public.pedir_mas_dias(): solo quien la tiene. Le avisa al pañol (herramienta.pide_plazo).
-- · public.responder_mas_dias(): el pañol se los da (usa extender_prestamo()) o le avisa que no (herramienta.plazo_negado).
-- · El pedido se borra solo cuando cambia la fecha del préstamo o la herramienta vuelve.
-- =====================================================================================
alter table public.asignaciones_herramienta
  add column pide_hasta  timestamptz,
  add column pide_motivo text check (pide_motivo is null or length(pide_motivo) <= 200),
  add column pide_en     timestamptz,
  add constraint asignaciones_herr_pide_check check ((pide_hasta is null) = (pide_en is null) and (pide_hasta is not null or pide_motivo is null));

create or replace function privado.cerrar_pedido_de_plazo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.devolucion_prevista_en is distinct from old.devolucion_prevista_en or new.devuelta_en is not null then
    new.pide_hasta := null;
    new.pide_motivo := null;
    new.pide_en := null;
  end if;
  return new;
end;
$$;
revoke all on function privado.cerrar_pedido_de_plazo() from public, anon, authenticated;
create trigger cerrar_pedido_de_plazo before update on public.asignaciones_herramienta
  for each row when (old.pide_en is not null) execute function privado.cerrar_pedido_de_plazo();

create or replace function public.pedir_mas_dias(p_asignacion uuid, p_hasta date, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tz     constant text := 'America/Argentina/Buenos_Aires';
  a        public.asignaciones_herramienta;
  h        public.herramientas;
  v_hasta  timestamptz;
  v_motivo text := nullif(left(btrim(coalesce(p_motivo, '')), 200), '');
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or auth.uid() is null or a.tecnico_id <> auth.uid() or not privado.tiene_permiso('herramientas.ver', a.empresa_id, null, a.tecnico_id) then
    raise exception 'Esa herramienta no la tenés vos.' using errcode = '42501';
  end if;
  if a.devuelta_en is not null or a.modalidad <> 'prestamo' or a.confirmada_en is null then
    raise exception 'Solo se piden más días de un préstamo que tenés a cargo.' using errcode = '22023';
  end if;
  -- El día que pidió, a la misma hora en que vencía.
  v_hasta := (p_hasta + (a.devolucion_prevista_en at time zone v_tz)::time) at time zone v_tz;
  if v_hasta is null or v_hasta <= now() or v_hasta <= a.devolucion_prevista_en or p_hasta > privado.hoy_ar() + 90 then
    raise exception 'Elegí un día posterior al de la devolución, hasta 90 días.' using errcode = '22023';
  end if;
  -- El mismo pedido otra vez (se cortó la señal): no se avisa de nuevo.
  if a.pide_hasta = v_hasta and a.pide_motivo is not distinct from v_motivo then
    return;
  end if;
  update public.asignaciones_herramienta set pide_hasta = v_hasta, pide_motivo = v_motivo, pide_en = now() where id = a.id;
  select * into h from public.herramientas where id = a.herramienta_id;
  perform privado.avisar_con_permiso('herramientas.administrar', a.empresa_id, null, 'herramienta.pide_plazo',
    'Pide más días: ' || h.nombre,
    privado.nombre_persona(a.tecnico_id) || ' la quiere tener hasta el ' || to_char(v_hasta at time zone v_tz, 'DD/MM/YYYY') || '.'
      || coalesce(' ' || v_motivo, ''),
    '/admin/herramientas/' || h.id, 'herramientas', h.id);
end;
$$;

create or replace function public.responder_mas_dias(p_asignacion uuid, p_dar boolean, p_comentario text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tz    constant text := 'America/Argentina/Buenos_Aires';
  a       public.asignaciones_herramienta;
  h       public.herramientas;
  v_coment text := nullif(left(btrim(coalesce(p_comentario, '')), 200), '');
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para extender préstamos.' using errcode = '42501';
  end if;
  if a.pide_en is null or a.devuelta_en is not null then
    raise exception 'Ese pedido ya se contestó.' using errcode = '22023';
  end if;
  if coalesce(p_dar, false) then
    perform public.extender_prestamo(a.id, a.pide_hasta, left(concat_ws('. ', 'Pidió más días', a.pide_motivo, v_coment), 300));
    return;
  end if;
  update public.asignaciones_herramienta set pide_hasta = null, pide_motivo = null, pide_en = null where id = a.id;
  select * into h from public.herramientas where id = a.herramienta_id;
  perform privado.notificar(a.empresa_id, a.tecnico_id, 'herramienta.plazo_negado', 'No hay más días: ' || h.nombre,
    'Devolvela antes del ' || to_char(a.devolucion_prevista_en at time zone v_tz, 'DD/MM/YYYY HH24:MI') || '.' || coalesce(' ' || v_coment, ''),
    '/admin/herramientas/' || h.id, 'herramientas', h.id);
end;
$$;
revoke all on function public.pedir_mas_dias(uuid, date, text), public.responder_mas_dias(uuid, boolean, text) from public, anon;
grant execute on function public.pedir_mas_dias(uuid, date, text), public.responder_mas_dias(uuid, boolean, text) to authenticated;
