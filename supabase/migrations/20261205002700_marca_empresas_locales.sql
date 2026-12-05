-- =====================================================================================
-- Marca por empresa y por local (ADR 040): logo de la empresa e imagen del local.
-- · empresas.logo_ruta: bucket 'marca', ruta empresa/{empresa_id}/{uuid}.{ext}. La cambia quien edita la empresa
--   (superadministrador o configuracion.administrar).
-- · locales.imagen_ruta: bucket 'marca', ruta local/{local_id}/{uuid}.{ext}. La cambia quien tiene locales.editar.
-- · El nombre de la empresa y del local ya existían y se editan como siempre.
-- · La ruta tiene que ser de esa empresa o ese local y el archivo tiene que estar subido.
-- =====================================================================================

alter table public.empresas add column logo_ruta text
  check (logo_ruta is null or logo_ruta ~ ('^empresa/' || id::text || '/[0-9a-f-]{36}\.(png|jpg|webp)$'));
alter table public.locales add column imagen_ruta text
  check (imagen_ruta is null or imagen_ruta ~ ('^local/' || id::text || '/[0-9a-f-]{36}\.(png|jpg|webp)$'));

-- El archivo tiene que estar subido al bucket 'marca'.
create or replace function privado.validar_imagen_marca()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_col   text := case when tg_table_name = 'empresas' then 'logo_ruta' else 'imagen_ruta' end;
  v_ruta  text := to_jsonb(new) ->> v_col;
  v_antes text := case when tg_op = 'UPDATE' then to_jsonb(old) ->> v_col end;
begin
  if v_ruta is not null and v_ruta is distinct from v_antes
     and not exists (select 1 from storage.objects o where o.bucket_id = 'marca' and o.name = v_ruta) then
    raise exception 'Primero subí la imagen.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger validar_logo before insert or update of logo_ruta on public.empresas
  for each row execute function privado.validar_imagen_marca();
create trigger validar_imagen before insert or update of imagen_ruta on public.locales
  for each row execute function privado.validar_imagen_marca();

-- ¿Puede subir esta imagen al bucket 'marca'? (empresa/{id}/... o local/{id}/...)
create or replace function privado.puede_subir_marca(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_partes text[];
  v_empresa uuid;
begin
  if p_ruta is null or p_ruta !~ '^(empresa|local)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$' then
    return false;
  end if;
  v_partes := string_to_array(p_ruta, '/');
  if v_partes[1] = 'empresa' then
    return privado.es_superadmin() or privado.tiene_permiso('configuracion.administrar', v_partes[2]::uuid);
  end if;
  select l.empresa_id into v_empresa from public.locales l where l.id = v_partes[2]::uuid;
  return found and privado.tiene_permiso('locales.editar', v_empresa, v_partes[2]::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;
revoke all on function privado.puede_subir_marca(text) from public, anon;
grant execute on function privado.puede_subir_marca(text) to authenticated;
revoke all on function privado.validar_imagen_marca() from public, anon, authenticated;

create policy gior_marca_empresas_locales on storage.objects for insert to authenticated
  with check (bucket_id = 'marca' and privado.puede_subir_marca(name));

-- La marca de la empresa para su gente (nombre y logo) ya sale de public.empresas (empresas_ver).
