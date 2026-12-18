-- =====================================================================================
-- ADR 115 – Eliminar una recorrida sin terminar.
-- Pedido: "Una recorrida no finalizada puede ser eliminada por quien la creó".
-- La OT no se borra de verdad: su historial de estados es evidencia que solo se agrega (regla 4) y la base no
-- deja borrar una OT con historial. "Eliminar" la pasa a Cancelada con el motivo, descarta el borrador del
-- formulario y la saca de las listas de trabajo abierto (como cualquier OT cancelada).
-- Solo: OT de origen "recorrida", creada por quien la elimina, sin terminar (nueva, asignada, en curso o
-- pausada) y sin ninguna respuesta enviada (si se envió, ya generó tickets).
-- =====================================================================================

create or replace function public.eliminar_recorrida(p_ot uuid, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot public.ordenes_trabajo;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or auth.uid() is null or v_ot.origen <> 'recorrida' or v_ot.creado_por is distinct from auth.uid() then
    raise exception 'Solo quien empezó la recorrida la puede eliminar.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v_ot.estado not in ('nueva', 'asignada', 'en_curso', 'pausada') then
    raise exception 'La recorrida ya terminó: no se puede eliminar.' using errcode = '22023', hint = 'recorrida_terminada';
  end if;
  if exists (select 1 from public.respuestas_formulario r where r.ot_id = p_ot and r.estado = 'enviada') then
    raise exception 'Ya enviaste el formulario y salieron tickets: no se puede eliminar.' using errcode = '22023',
      hint = 'recorrida_enviada';
  end if;

  delete from public.respuestas_formulario where ot_id = p_ot and estado = 'borrador';

  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo set estado = 'cancelada', version = p_version where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo, motivo)
  values (v_ot.empresa_id, p_ot, v_ot.estado, 'cancelada', 'Recorrida eliminada por quien la empezó.');
  perform privado.emitir_evento('ot.estado_cambiado', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('de', v_ot.estado, 'a', 'cancelada'));
end;
$$;

revoke all on function public.eliminar_recorrida(uuid, integer) from public, anon;
grant execute on function public.eliminar_recorrida(uuid, integer) to authenticated;
