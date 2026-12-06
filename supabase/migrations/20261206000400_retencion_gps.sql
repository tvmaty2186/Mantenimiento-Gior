-- =====================================================================================
-- Seguimiento GPS: frecuencia y retención (ADR 047, pedido del dueño).
-- · La app manda la posición cada 2 minutos como máximo: intervalo_seg entre 30 y 120.
-- · Las posiciones se guardan 15 días; después se borran solas (tarea diaria con pg_cron).
--   Solo las borra privado.purgar_ubicaciones(); nadie las puede editar ni borrar a mano.
-- · Las posiciones ya no se copian a public.auditoria (eran la mitad del espacio y no se muestran
--   en el historial). La tabla sigue siendo solo INSERT para las personas.
-- · Los sellos de ubicación de otras evidencias (conformidades, entregas, auditorías) no se tocan.
-- =====================================================================================

alter table public.config_seguimiento drop constraint config_seguimiento_intervalo_seg_check;
update public.config_seguimiento set intervalo_seg = 120 where intervalo_seg > 120;
alter table public.config_seguimiento add constraint config_seguimiento_intervalo_seg_check
  check (intervalo_seg between 30 and 120);

drop trigger auditar on public.ubicaciones_tecnico;
drop trigger inmutable on public.ubicaciones_tecnico;

-- No se editan nunca; se borran solo desde la purga y solo si tienen más de 15 días.
create or replace function privado.ubicaciones_solo_purga()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and current_setting('gior.purga_ubicaciones', true) = 'si'
     and old.registrada_en < now() - interval '15 days' then
    return old;
  end if;
  raise exception 'Los registros de % no se pueden modificar ni eliminar.', tg_table_name
    using errcode = '42501';
end;
$$;

create trigger inmutable before update or delete on public.ubicaciones_tecnico
  for each row execute function privado.ubicaciones_solo_purga();

-- Borra las posiciones de más de 15 días de todas las empresas. Devuelve cuántas borró.
create or replace function privado.purgar_ubicaciones()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_borradas integer;
begin
  perform set_config('gior.purga_ubicaciones', 'si', true);
  delete from public.ubicaciones_tecnico where registrada_en < now() - interval '15 days';
  get diagnostics v_borradas = row_count;
  perform set_config('gior.purga_ubicaciones', '', true);
  return v_borradas;
end;
$$;

revoke all on function privado.purgar_ubicaciones() from public;
revoke all on function privado.ubicaciones_solo_purga() from public;

-- Todos los días a las 4:17 de Argentina (7:17 UTC), si el proyecto tiene pg_cron (Supabase lo trae).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-purgar-ubicaciones', '17 7 * * *', 'select privado.purgar_ubicaciones()');
  end if;
end;
$$;
