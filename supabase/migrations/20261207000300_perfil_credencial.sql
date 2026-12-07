-- Mi perfil y credencial digital en la app (ADR 067).
-- · fotos_perfil: la foto de cada persona en cada empresa. Solo INSERT (cada foto nueva es una versión; la vigente
--   es la última y las anteriores quedan como historial). Bucket privado 'fotos-perfil', ruta
--   {empresa_id}/{usuario_id}/{uuid}.jpg. La sube solo la propia persona; no se reemplaza ni se borra.
-- · membresias.credencial: código de la credencial (va en el QR). public.verificar_credencial lo valida sin sesión
--   y solo devuelve nombre, empresa, rol y si está vigente.
-- · public.mi_perfil: todo lo del perfil de la persona en una consulta (la app lo guarda para verlo sin señal).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-perfil', 'fotos-perfil', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

alter table public.membresias add column credencial uuid not null default gen_random_uuid();
create unique index membresias_credencial_uq on public.membresias (credencial);

create table public.fotos_perfil (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  usuario_id  uuid not null references public.usuarios (id),
  ruta        text not null unique,
  sha256      text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  creado_en   timestamptz not null default now(),
  check (ruta ~ ('^' || empresa_id::text || '/' || usuario_id::text || '/[0-9a-f-]{36}\.jpg$'))
);
create index fotos_perfil_usuario_idx on public.fotos_perfil (empresa_id, usuario_id, creado_en desc);

create trigger auditar after insert on public.fotos_perfil
  for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.fotos_perfil
  for each row execute function privado.impedir_cambios();

alter table public.fotos_perfil enable row level security;
-- La ve la persona y quien puede ver sus datos de técnico o los usuarios de la empresa.
create policy fotos_perfil_ver on public.fotos_perfil for select to authenticated
  using (privado.puede_ver_tecnico(empresa_id, usuario_id) or privado.tiene_permiso('usuarios.ver', empresa_id));
revoke all on public.fotos_perfil from anon, authenticated;
grant select on public.fotos_perfil to authenticated;

-- ¿La ruta es de la propia persona en una empresa donde está activa?
create or replace function privado.puede_subir_foto_perfil(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if p_ruta !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then
    return false;
  end if;
  return split_part(p_ruta, '/', 2) = auth.uid()::text
     and exists (select 1 from public.membresias m
                 where m.usuario_id = auth.uid() and m.activo
                   and m.empresa_id::text = split_part(p_ruta, '/', 1));
end;
$$;

create policy gior_fotos_perfil_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-perfil' and privado.puede_subir_foto_perfil(name));
create policy gior_fotos_perfil_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos-perfil' and exists (select 1 from public.fotos_perfil f where f.ruta = name));

-- Registra la foto ya subida a Storage como la vigente.
create or replace function public.guardar_foto_perfil(p_empresa uuid, p_ruta text, p_sha256 text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not privado.puede_subir_foto_perfil(p_ruta) or split_part(p_ruta, '/', 1) <> p_empresa::text then
    raise exception 'No podés cargar esa foto.' using errcode = '42501';
  end if;
  if not exists (select 1 from storage.objects o
                 where o.bucket_id = 'fotos-perfil' and o.name = p_ruta and o.owner_id = auth.uid()::text) then
    raise exception 'La foto no se subió. Probá de nuevo.' using errcode = 'P0002';
  end if;
  insert into public.fotos_perfil (empresa_id, usuario_id, ruta, sha256)
  values (p_empresa, auth.uid(), p_ruta, p_sha256)
  returning id into v_id;
  return v_id;
end;
$$;

-- Todo el perfil de la persona en la empresa.
create or replace function public.mi_perfil(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'nombre', u.nombre,
    'apellido', u.apellido,
    'telefono', u.telefono,
    'empresa', e.nombre,
    'rol', r.nombre,
    'desde', m.creado_en,
    'vigente', m.activo and u.activo,
    'credencial', m.credencial,
    'especialidades', coalesce((
      select jsonb_agg(a.nombre order by a.nombre)
      from public.tecnico_especialidades te join public.areas_gestion a on a.id = te.area_gestion_id
      where te.empresa_id = p_empresa and te.usuario_id = u.id), '[]'::jsonb),
    'locales', coalesce((
      select jsonb_agg(l.nombre order by l.nombre)
      from public.tecnico_locales tl join public.locales l on l.id = tl.local_id
      where tl.empresa_id = p_empresa and tl.usuario_id = u.id), '[]'::jsonb),
    'foto', (select f.ruta from public.fotos_perfil f
             where f.empresa_id = p_empresa and f.usuario_id = u.id order by f.creado_en desc limit 1))
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join public.empresas e on e.id = m.empresa_id
  join public.roles r on r.id = m.rol_id
  where m.empresa_id = p_empresa and m.usuario_id = auth.uid() and m.activo;
$$;

-- Verificación pública de la credencial (QR): sin sesión, solo lo necesario para comprobarla.
create or replace function public.verificar_credencial(p_codigo uuid)
returns table (nombre text, empresa text, rol text, vigente boolean)
language sql stable security definer
set search_path = ''
as $$
  select trim(u.nombre || ' ' || u.apellido), e.nombre, r.nombre, m.activo and u.activo and e.activo
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join public.empresas e on e.id = m.empresa_id
  join public.roles r on r.id = m.rol_id
  where m.credencial = p_codigo;
$$;

revoke all on function privado.puede_subir_foto_perfil(text) from public, anon;
grant execute on function privado.puede_subir_foto_perfil(text) to authenticated;
revoke all on function public.guardar_foto_perfil(uuid, text, text) from public, anon;
grant execute on function public.guardar_foto_perfil(uuid, text, text) to authenticated;
revoke all on function public.mi_perfil(uuid) from public, anon;
grant execute on function public.mi_perfil(uuid) to authenticated;
revoke all on function public.verificar_credencial(uuid) from public;
grant execute on function public.verificar_credencial(uuid) to anon, authenticated;
