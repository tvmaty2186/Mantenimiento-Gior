-- Prueba de punta a punta (16/12): si alguien abre su enlace y no elige la clave, queda "Activo"
-- y el panel no tenía cómo mandarle otro enlace. La gestión tiene que salir del sistema (ADR 109).
-- Ahora el administrador puede pedir un enlace para elegir clave nueva para cualquier persona activa
-- de la empresa, haya entrado o no. Nadie ve ni escribe la clave: la elige la persona con el enlace.
-- Para que el enlace no sirva para tomar una cuenta con más poder, no se da si:
--   · es para uno mismo;
--   · la persona es superadministrador;
--   · su rol tiene algún permiso que quien lo pide no tiene;
--   · la persona está activa en otra empresa (el enlace le abriría esa también).
create or replace function public.email_para_reenviar(p_empresa uuid, p_usuario uuid)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text;
  v_rol   uuid;
begin
  if not privado.tiene_permiso('usuarios.invitar', p_empresa) then
    raise exception 'No tenés permiso para invitar usuarios.' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'Tu propia clave la cambiás desde Mi legajo.' using errcode = '42501';
  end if;
  select au.email, m.rol_id into v_email, v_rol
  from public.membresias m join auth.users au on au.id = m.usuario_id
  where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo;
  if v_email is null then
    raise exception 'Esa persona no está activa en la empresa.' using errcode = '22023';
  end if;
  if not privado.es_superadmin() then
    if exists (select 1 from public.usuarios u where u.id = p_usuario and u.es_superadmin) then
      raise exception 'No podés pedir un enlace para esta persona.' using errcode = '42501';
    end if;
    if exists (select 1 from public.rol_permisos rp
               where rp.rol_id = v_rol
                 and coalesce(privado.alcance_actual(rp.permiso_codigo, p_empresa) < rp.alcance, true)) then
      raise exception 'No podés pedir un enlace para esta persona: tiene permisos que vos no tenés.' using errcode = '42501';
    end if;
    if exists (select 1 from public.membresias m
               where m.usuario_id = p_usuario and m.empresa_id <> p_empresa and m.activo) then
      raise exception 'Esta persona también está en otra empresa: el enlace lo pide un superadministrador.' using errcode = '42501';
    end if;
  end if;
  return v_email;
end;
$$;

revoke all on function public.email_para_reenviar(uuid, uuid) from public, anon;
grant execute on function public.email_para_reenviar(uuid, uuid) to authenticated;
