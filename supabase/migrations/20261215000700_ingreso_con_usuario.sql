-- Ingreso con nombre de usuario sin mostrar el mail (revisión de seguridad, 15/12).
--
-- Antes: public.email_para_ingresar(usuario) devolvía el mail a cualquiera, sin sesión,
-- así que adivinando un usuario se conocía el mail de la persona.
-- Ahora: public.ingresar_con_usuario(usuario, contraseña) devuelve el mail SOLO si la
-- contraseña es correcta (la misma que guarda Supabase Auth), y corta después de varios
-- intentos fallidos:
--   · 5 por nombre de usuario en 15 minutos;
--   · 30 por dirección IP en 15 minutos (cuando la conexión la informa).
-- Con el mail, la app y el panel entran como siempre con signInWithPassword.

create table privado.intentos_ingreso (
  id         bigint generated always as identity primary key,
  usuario    text not null,
  ip         text,
  creado_en  timestamptz not null default now()
);
create index intentos_ingreso_usuario_idx on privado.intentos_ingreso (usuario, creado_en);
create index intentos_ingreso_ip_idx on privado.intentos_ingreso (ip, creado_en) where ip is not null;
alter table privado.intentos_ingreso enable row level security;
revoke all on privado.intentos_ingreso from public, anon, authenticated;

-- IP de quien llama, según los encabezados que pasa la API (vacía si no hay).
create or replace function privado.ip_de_la_llamada()
returns text
language plpgsql stable
set search_path = ''
as $$
declare
  h jsonb;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    return null;
  end;
  return nullif(trim(split_part(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', h ->> 'x-forwarded-for', ''), ',', 1)), '');
end;
$$;
revoke all on function privado.ip_de_la_llamada() from public, anon, authenticated;

create or replace function public.ingresar_con_usuario(p_usuario text, p_contrasena text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_usuario text := left(lower(trim(coalesce(p_usuario, ''))), 60);
  v_ip      text := privado.ip_de_la_llamada();
  v_email   text;
  v_hash    text;
begin
  delete from privado.intentos_ingreso where creado_en < now() - interval '1 day';

  if (select count(*) from privado.intentos_ingreso
       where usuario = v_usuario and creado_en > now() - interval '15 minutes') >= 5
     or (v_ip is not null and (select count(*) from privado.intentos_ingreso
       where ip = v_ip and creado_en > now() - interval '15 minutes') >= 30) then
    raise exception 'Demasiados intentos. Esperá 15 minutos y probá de nuevo.' using errcode = '53400';
  end if;

  select au.email::text, au.encrypted_password::text into v_email, v_hash
    from public.usuarios u join auth.users au on au.id = u.id
   where u.nombre_usuario = v_usuario and u.activo
   limit 1;

  if v_hash is not null and v_hash <> '' and coalesce(p_contrasena, '') <> ''
     and v_hash = extensions.crypt(p_contrasena, v_hash) then
    delete from privado.intentos_ingreso where usuario = v_usuario;
    return v_email;
  end if;

  insert into privado.intentos_ingreso (usuario, ip) values (v_usuario, v_ip);
  return null;
end;
$$;
revoke all on function public.ingresar_con_usuario(text, text) from public;
grant execute on function public.ingresar_con_usuario(text, text) to anon, authenticated;

-- La función vieja deja de existir: ya no se puede pedir el mail sin la contraseña.
drop function public.email_para_ingresar(text);
