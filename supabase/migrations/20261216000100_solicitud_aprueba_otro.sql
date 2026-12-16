-- ADR 103 (informe de prueba del 15/12): quien pide una solicitud no la aprueba si hay otra persona que pueda
-- aprobarla. Si es la única que puede (empresa chica), sí la aprueba, para que no quede trabada.

create or replace function privado.otro_aprueba_solicitud(p_solicitud uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.solicitudes s
    cross join lateral privado.usuarios_con_permiso('solicitudes.aprobar', s.empresa_id, s.local_id) as u(id)
    where s.id = p_solicitud and u.id <> s.solicitante_id
  );
$$;
revoke all on function privado.otro_aprueba_solicitud(uuid) from public, anon, authenticated;

-- Para el panel: si la persona actual puede aprobar esta solicitud (mismo control que cambiar_estado_solicitud).
create or replace function public.puedo_aprobar_solicitud(p_solicitud uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.solicitudes s
    where s.id = p_solicitud and s.estado = 'nueva' and privado.puede_ver_solicitud(s.id)
      and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
      and (auth.uid() <> s.solicitante_id or not privado.otro_aprueba_solicitud(s.id))
  );
$$;
revoke all on function public.puedo_aprobar_solicitud(uuid) from public, anon;
grant execute on function public.puedo_aprobar_solicitud(uuid) to authenticated;

create or replace function public.cambiar_estado_solicitud(p_solicitud uuid, p_accion text, p_comentario text, p_version integer)
returns public.estado_solicitud
language plpgsql security definer
set search_path = ''
as $$
declare
  s        public.solicitudes;
  v_coment text := nullif(trim(coalesce(p_comentario, '')), '');
  v_ok     boolean;
  d        record;
begin
  select * into s from public.solicitudes where id = p_solicitud for update;
  if not found or not privado.puede_ver_solicitud(p_solicitud) then
    raise exception 'La solicitud no existe.' using errcode = '42501';
  end if;
  if s.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001';
  end if;

  v_ok := case p_accion
    when 'aprobar'   then s.estado = 'nueva' and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
                       and (auth.uid() <> s.solicitante_id or not privado.otro_aprueba_solicitud(s.id))
    when 'rechazar'  then (s.estado = 'nueva' and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id))
                       or (s.estado = 'en_compras' and privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id))
                       or (s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id))
    when 'cancelar'  then s.estado in ('nueva', 'en_compras', 'en_panol') and auth.uid() in (s.solicitante_id, s.para_usuario_id)
    when 'a_compras' then s.estado = 'en_panol' and privado.tiene_permiso('entregas.registrar', s.empresa_id)
    when 'a_panol'   then s.estado = 'en_compras' and privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id)
    when 'comentar'  then s.estado not in ('entregada', 'rechazada', 'cancelada')
                       and (auth.uid() in (s.solicitante_id, s.para_usuario_id)
                            or privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id)
                            or privado.tiene_permiso('solicitudes.gestionar_area', s.empresa_id)
                            or privado.tiene_permiso('entregas.registrar', s.empresa_id))
    else null
  end;
  if p_accion = 'aprobar' and not v_ok and s.estado = 'nueva' and auth.uid() = s.solicitante_id
     and privado.tiene_permiso('solicitudes.aprobar', s.empresa_id, s.local_id) then
    raise exception 'La pediste vos: la tiene que aprobar otra persona.' using errcode = '42501';
  end if;
  if v_ok is null then
    raise exception 'Acción desconocida.' using errcode = '22023';
  elsif not v_ok then
    raise exception 'No podés hacer esto con la solicitud en este momento.' using errcode = '42501';
  end if;
  if p_accion in ('rechazar', 'a_compras', 'comentar') and v_coment is null then
    raise exception 'Escribí un comentario.' using errcode = '22023';
  end if;

  if p_accion = 'comentar' then
    perform privado.historial_solicitud(s, v_coment);
    return s.estado;
  end if;

  if p_accion = 'aprobar' then
    select * into d from privado.destino_solicitud(s.id);
    s := privado.mover_solicitud(s.id, d.estado, d.area_id, v_coment, p_version);
  elsif p_accion = 'a_compras' then
    s := privado.mover_solicitud(s.id, 'en_compras', privado.area_solicitud_por_funcion(s.empresa_id, 'compras'), v_coment, p_version);
  elsif p_accion = 'a_panol' then
    s := privado.mover_solicitud(s.id, 'en_panol',
      coalesce((select a.id from public.tipos_solicitud t join public.areas_solicitud a on a.id = t.area_id and a.activo and a.funcion = 'entrega'
                where t.id = s.tipo_id), privado.area_solicitud_por_funcion(s.empresa_id, 'entrega')),
      v_coment, p_version);
  else
    s := privado.mover_solicitud(s.id, (case p_accion when 'rechazar' then 'rechazada' else 'cancelada' end)::public.estado_solicitud,
      null, v_coment, p_version);
  end if;
  return s.estado;
end;
$$;
