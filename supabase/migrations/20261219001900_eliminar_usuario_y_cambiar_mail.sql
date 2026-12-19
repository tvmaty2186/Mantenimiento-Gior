-- ADR 139: eliminar a una persona de la empresa y cambiarle el mail.
--
-- Eliminar: el historial (OT, firmas, movimientos, auditoría) apunta a la persona y es inmutable, así que la
-- cuenta nunca se borra de verdad. Se la saca de la empresa (membresía, locales, especialidades, técnicos a cargo,
-- áreas, avisos) y, si no queda en ninguna otra empresa, se cierra la cuenta: la Edge Function "invitar" la
-- bloquea y le cambia el mail por uno interno, y acá se le cambia el nombre de usuario. Así el mail y el usuario
-- quedan libres para dar de alta a otra persona (o a la misma, con una cuenta nueva). Los nombres en el historial
-- siguen iguales.
-- No se puede si tiene OT abiertas o herramientas a cargo: primero se reasignan o se devuelven.
--
-- Cambiar mail: lo valida la base (permiso, jerarquía de ADR 116, que el mail no lo use otra cuenta) y lo cambia
-- la Edge Function con la clave de servicio. Sin mail: queda "<usuario>@sin-mail.invalid" y entra con su usuario.

-- ¿Quién puede tocar la cuenta de esta persona? Mismos límites que el enlace o la contraseña nueva (ADR 109 y 112).
create or replace function privado.validar_gestion_cuenta(p_empresa uuid, p_usuario uuid, p_permiso text)
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso(p_permiso, p_empresa) then
    raise exception 'No tenés permiso para hacer esto.' using errcode = '42501';
  end if;
  if p_usuario = auth.uid() then
    raise exception 'No podés hacerlo con tu propio usuario.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.membresias m where m.empresa_id = p_empresa and m.usuario_id = p_usuario) then
    raise exception 'Esa persona no es de la empresa.' using errcode = '22023';
  end if;
  if not privado.es_superadmin() then
    if not privado.puede_gestionar_usuario(p_empresa, p_usuario) then
      raise exception 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' using errcode = '42501';
    end if;
  end if;
end;
$$;

-- Valida el mail nuevo y devuelve el que hay que guardar (el interno si se deja vacío).
create or replace function public.mail_para_cambiar(p_empresa uuid, p_usuario uuid, p_email text)
returns text
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_usuario text;
begin
  perform privado.validar_gestion_cuenta(p_empresa, p_usuario, 'usuarios.editar');
  if not privado.es_superadmin() and exists (
    select 1 from public.membresias m where m.usuario_id = p_usuario and m.empresa_id <> p_empresa) then
    raise exception 'Esta persona también está en otra empresa: el mail lo cambia un superadministrador.' using errcode = '42501';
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

-- Saca a la persona de la empresa. Devuelve si hay que cerrar la cuenta (no queda en otra empresa).
create or replace function public.eliminar_usuario(p_empresa uuid, p_usuario uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot int;
  v_herramientas int;
  v_cerrar boolean;
begin
  perform privado.validar_gestion_cuenta(p_empresa, p_usuario, 'usuarios.desactivar');

  select count(distinct o.id) into v_ot
  from public.ot_tecnicos t join public.ordenes_trabajo o on o.id = t.ot_id
  where t.empresa_id = p_empresa and t.usuario_id = p_usuario
    and o.estado in ('nueva', 'asignada', 'en_curso', 'pausada', 'devuelta');
  if v_ot > 0 then
    raise exception 'Tiene % OT abiertas: reasignalas antes de eliminarlo.', v_ot using errcode = '22023';
  end if;
  select count(*) into v_herramientas
  from public.asignaciones_herramienta a
  where a.empresa_id = p_empresa and a.tecnico_id = p_usuario and a.devuelta_en is null;
  if v_herramientas > 0 then
    raise exception 'Tiene % herramientas a cargo: que las devuelva antes de eliminarlo.', v_herramientas using errcode = '22023';
  end if;

  delete from public.membresia_tecnicos where empresa_id = p_empresa and tecnico_id = p_usuario;
  delete from public.tecnico_locales where empresa_id = p_empresa and usuario_id = p_usuario;
  delete from public.tecnico_especialidades where empresa_id = p_empresa and usuario_id = p_usuario;
  delete from public.area_solicitud_miembros where empresa_id = p_empresa and usuario_id = p_usuario;
  delete from public.preferencias_avisos where empresa_id = p_empresa and usuario_id = p_usuario;
  update public.dispositivos_push set activo = false where empresa_id = p_empresa and usuario_id = p_usuario and activo;
  update public.suscripciones_avisos_web set activo = false where empresa_id = p_empresa and usuario_id = p_usuario and activo;
  update public.planes_mantenimiento set tecnico_id = null where empresa_id = p_empresa and tecnico_id = p_usuario;
  -- La membresía se lleva sus locales y técnicos a cargo; la base cuida que no quede la empresa sin administrador.
  delete from public.membresias where empresa_id = p_empresa and usuario_id = p_usuario;

  v_cerrar := not exists (select 1 from public.membresias m where m.usuario_id = p_usuario)
              and not exists (select 1 from public.usuarios u where u.id = p_usuario and u.es_superadmin);
  if v_cerrar then
    update public.usuarios set nombre_usuario = 'eliminado-' || left(replace(p_usuario::text, '-', ''), 12)
    where id = p_usuario;
  end if;
  return jsonb_build_object('cerrar_cuenta', v_cerrar);
end;
$$;

revoke all on function privado.validar_gestion_cuenta(uuid, uuid, text) from public, anon;
grant execute on function privado.validar_gestion_cuenta(uuid, uuid, text) to authenticated;
revoke all on function public.mail_para_cambiar(uuid, uuid, text) from public, anon;
grant execute on function public.mail_para_cambiar(uuid, uuid, text) to authenticated;
revoke all on function public.eliminar_usuario(uuid, uuid) from public, anon;
grant execute on function public.eliminar_usuario(uuid, uuid) to authenticated;
