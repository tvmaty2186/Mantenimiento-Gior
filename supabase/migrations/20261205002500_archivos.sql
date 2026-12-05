-- =====================================================================================
-- Archivos en Supabase Storage (ADR 038).
-- · Bucket privado 'archivos'. Ruta: {empresa_id}/{entidad}/{entidad_id}/{uuid}.{ext}
-- · public.archivos: un registro por archivo (nombre, tipo real, tamaño, SHA-256, quién y cuándo).
--   Solo INSERT: un archivo nuevo es una versión nueva; los anteriores quedan como historial.
-- · Quién lo ve y quién lo sube sale de la entidad (por ahora 'documento': documentos.ver / documentos.subir).
-- · Se lee con URL firmada corta generada en el servidor; el tipo y el tamaño se validan en el servidor.
-- =====================================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('archivos', 'archivos', false, 4194304, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

create table public.archivos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  entidad     text not null check (entidad in ('documento')),
  entidad_id  uuid not null,
  ruta        text not null unique,
  nombre      text not null check (length(trim(nombre)) between 1 and 200),
  tipo_mime   text not null check (tipo_mime in (
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  tamano      integer not null check (tamano between 1 and 4194304),
  sha256      text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  subido_por  uuid not null default auth.uid() references public.usuarios (id),
  creado_en   timestamptz not null default now(),
  check (ruta ~ ('^' || empresa_id::text || '/' || entidad || '/' || entidad_id::text || '/[0-9a-f-]{36}\.[a-z]{3,4}$'))
);
create index archivos_entidad_idx on public.archivos (entidad, entidad_id, creado_en desc);

-- ¿El usuario puede ver la entidad del archivo? (mismas reglas que la tabla de la entidad)
create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  end if;
  return false;
end;
$$;

-- ¿El usuario puede subir archivos a la entidad?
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
  end if;
  return false;
end;
$$;

-- Lee la ruta {empresa}/{entidad}/{id}/{archivo} y dice si el usuario puede subir ahí.
create or replace function privado.puede_subir_ruta(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_partes text[];
begin
  if p_ruta is null or p_ruta !~ '^[0-9a-f-]{36}/[a-z_]+/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z]{3,4}$' then
    return false;
  end if;
  v_partes := string_to_array(p_ruta, '/');
  return privado.puede_subir_entidad(v_partes[2], v_partes[3]::uuid, v_partes[1]::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;

-- El registro solo se crea si el archivo ya está subido, por la misma persona.
create or replace function privado.archivo_subido(p_ruta text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from storage.objects o
                 where o.bucket_id = 'archivos' and o.name = p_ruta and o.owner_id = auth.uid()::text);
$$;

create trigger auditar after insert on public.archivos
  for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.archivos
  for each row execute function privado.impedir_cambios();

alter table public.archivos enable row level security;
create policy archivos_ver on public.archivos for select to authenticated
  using (privado.puede_ver_entidad(entidad, entidad_id, empresa_id));
create policy archivos_crear on public.archivos for insert to authenticated
  with check (subido_por = auth.uid()
              and privado.puede_subir_entidad(entidad, entidad_id, empresa_id)
              and privado.archivo_subido(ruta));

revoke all on public.archivos from anon, authenticated;
grant select on public.archivos to authenticated;
grant insert (empresa_id, entidad, entidad_id, ruta, nombre, tipo_mime, tamano, sha256) on public.archivos to authenticated;

-- Storage: subir solo donde la entidad lo permite (sin reemplazar ni borrar); leer solo lo registrado y visible.
create policy gior_archivos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'archivos' and privado.puede_subir_ruta(name));
create policy gior_archivos_ver on storage.objects for select to authenticated
  using (bucket_id = 'archivos' and exists (select 1 from public.archivos a where a.ruta = name));

revoke all on function privado.puede_ver_entidad(text, uuid, uuid) from public, anon;
revoke all on function privado.puede_subir_entidad(text, uuid, uuid) from public, anon;
revoke all on function privado.puede_subir_ruta(text) from public, anon;
revoke all on function privado.archivo_subido(text) from public, anon;
grant execute on function privado.puede_ver_entidad(text, uuid, uuid) to authenticated;
grant execute on function privado.puede_subir_entidad(text, uuid, uuid) to authenticated;
grant execute on function privado.puede_subir_ruta(text) to authenticated;
grant execute on function privado.archivo_subido(text) to authenticated;
