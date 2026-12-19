-- ADR 139 (completa): el mail es un campo más del legajo.
-- · Cada persona cambia o agrega su propio mail (en Mi legajo del panel o en Editar mis datos de la app).
--   Es su cuenta: vale para todas sus empresas.
-- · Quien gestiona usuarios (editar o invitar) lo cambia o agrega a personas de un rol menor, cuando quiera
--   (activas o dadas de baja). Si la persona está en otra empresa, lo cambia un superadministrador.
create or replace function public.mail_para_cambiar(p_empresa uuid, p_usuario uuid, p_email text)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_usuario text;
begin
  if auth.uid() is null then
    raise exception 'Ingresá de nuevo.' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() then
    if not privado.es_superadmin()
       and not exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario) then
      raise exception 'No sos parte de esta empresa.' using errcode = '42501';
    end if;
  else
    if not (privado.tiene_permiso('usuarios.editar', p_empresa) or privado.tiene_permiso('usuarios.invitar', p_empresa)) then
      raise exception 'No tenés permiso para hacer esto.' using errcode = '42501';
    end if;
    if not exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario) then
      raise exception 'Esa persona no es de la empresa.' using errcode = '22023';
    end if;
    if not privado.es_superadmin() then
      if not privado.puede_gestionar_usuario(p_empresa, p_usuario) then
        raise exception 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' using errcode = '42501';
      end if;
      if exists (select 1 from public.membresias m where m.usuario_id = p_usuario and m.empresa_id <> p_empresa) then
        raise exception 'Esta persona también está en otra empresa: el mail lo cambia un superadministrador.' using errcode = '42501';
      end if;
    end if;
  end if;
  if v_email = '' then
    select u.nombre_usuario into v_usuario from public.usuarios u where u.id = p_usuario;
    if v_usuario is null then
      raise exception 'Ponele un nombre de usuario antes de quitarle el mail.' using errcode = '22023';
    end if;
    v_email := v_usuario || '@sin-mail.invalid';
  elsif length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or v_email like '%@sin-mail.invalid' then
    raise exception 'Escribí un email válido.' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users au where lower(au.email) = v_email and au.id <> p_usuario) then
    raise exception 'Ya hay otra cuenta con ese mail.' using errcode = '22023';
  end if;
  return v_email;
end;
$$;

revoke all on function public.mail_para_cambiar(uuid, uuid, text) from public, anon;
grant execute on function public.mail_para_cambiar(uuid, uuid, text) to authenticated;
