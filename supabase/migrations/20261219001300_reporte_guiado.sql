-- =====================================================================================
-- Reporte guiado del portal del local (ADR 131).
-- El encargado contesta con toques qué pasa (síntomas), si hay peligro, si funciona, si afecta la venta,
-- desde cuándo, a qué hora puede ir el técnico y con quién habla. Queda en el pedido tal como lo contó:
-- se carga al crearlo y no se edita después (no hay permiso de UPDATE para estas columnas).
-- Con algún peligro el pedido queda Urgente y de atención inmediata, diga lo que diga el que lo manda.
-- Los valores coinciden con packages/shared/src/reporte.ts.
-- =====================================================================================

alter table public.tickets
  add column sintomas text[] not null default '{}'
    check (sintomas <@ array['no_prende', 'no_enfria', 'no_calienta', 'hace_ruido', 'pierde_agua', 'huele_raro',
                             'salta_termica', 'se_rompio', 'otro']::text[]),
  add column peligros text[] not null default '{}'
    check (peligros <@ array['olor_gas', 'chispas_humo', 'agua_electricidad', 'persona_lastimada']::text[]),
  add column funciona text check (funciona in ('si', 'a_medias', 'no')),
  add column afecta_venta text check (afecta_venta in ('no', 'un_poco', 'paro_sector')),
  add column desde text check (desde in ('hoy', 'ayer', 'dias')),
  add column horario text check (horario in ('cuando_quiera', 'antes_abrir', 'despues_cerrar', 'otro')),
  add column horario_detalle text check (horario_detalle is null or length(horario_detalle) <= 120),
  add column contacto_nombre text check (contacto_nombre is null or length(contacto_nombre) <= 120),
  add column contacto_telefono text check (contacto_telefono is null or length(contacto_telefono) <= 40);

comment on column public.tickets.sintomas is 'Qué pasa, elegido por el local al reportar (ADR 131).';
comment on column public.tickets.peligros is 'Peligros marcados al reportar: con alguno el pedido es urgente (ADR 131).';

grant insert (sintomas, peligros, funciona, afecta_venta, desde, horario, horario_detalle, contacto_nombre, contacto_telefono)
  on public.tickets to authenticated;

create or replace function privado.ticket_peligro_urgente()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if cardinality(new.peligros) > 0 then
    new.urgencia := 'urgente';
    new.atencion := 'inmediata';
  end if;
  return new;
end;
$$;

create trigger peligro_urgente before insert on public.tickets
  for each row execute function privado.ticket_peligro_urgente();
