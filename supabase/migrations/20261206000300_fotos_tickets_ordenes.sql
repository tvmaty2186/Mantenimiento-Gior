-- =====================================================================================
-- Fotos y archivos en tickets y órdenes de trabajo (ADR 043). Usa el bucket privado 'archivos' (ADR 038).
-- · Ticket: los ve y los sube quien ve el ticket (el encargado de ese local, quien gestiona tickets).
-- · Orden de trabajo: los ve y los sube quien ve la OT (técnicos asignados, quien gestiona órdenes).
-- · Igual que siempre: los archivos no se cambian ni se borran; uno nuevo es otro registro.
-- =====================================================================================

alter table public.archivos drop constraint archivos_entidad_check;
alter table public.archivos add constraint archivos_entidad_check check (entidad in ('documento', 'auditoria_item', 'ticket', 'orden'));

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
  end if;
  return false;
end;
$$;
