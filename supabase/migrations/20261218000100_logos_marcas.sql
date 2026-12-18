-- ADR 113 – Logo de cada marca de locales (pedido del dueño: "cargá en la lista de locales las fotos de cada marca").
-- · public.marcas_locales: un logo por marca y empresa. La marca sigue siendo el texto de locales.marca (ADR 085);
--   el logo se busca por nombre, sin importar mayúsculas. Así no cambian la importación ni el formulario del local.
-- · logo_ruta: bucket público 'marca', ruta marca_local/{id}/{uuid}.{ext} (PNG, JPG o WEBP, igual que ADR 040).
-- · La ve cualquier miembro de la empresa; la crea o cambia quien tiene locales.editar.

create table public.marcas_locales (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 80),
  logo_ruta       text,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  constraint marcas_locales_logo_ruta check (
    logo_ruta is null or logo_ruta ~ ('^marca_local/' || id::text || '/[0-9a-f-]{36}\.(png|jpg|webp)$'))
);
create unique index marcas_locales_nombre_uq on public.marcas_locales (empresa_id, lower(nombre));
comment on table public.marcas_locales is 'Logo de cada marca de locales (ADR 113): se une a locales.marca por nombre.';

-- Nombre sin espacios de más; la empresa y el nombre no cambian (el logo es lo que se edita).
create or replace function privado.preparar_marca_local()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := regexp_replace(btrim(new.nombre), '\s+', ' ', 'g');
  if tg_op = 'UPDATE' and (new.empresa_id is distinct from old.empresa_id or new.nombre is distinct from old.nombre) then
    raise exception 'La marca no cambia de empresa ni de nombre.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- El archivo tiene que estar subido al bucket 'marca' (ADR 040). Ahora también para marcas_locales.
create or replace function privado.validar_imagen_marca()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_col   text := case when tg_table_name in ('empresas', 'marcas_locales') then 'logo_ruta' else 'imagen_ruta' end;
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

create trigger preparar before insert or update on public.marcas_locales for each row execute function privado.preparar_marca_local();
create trigger antes_de_guardar before insert or update on public.marcas_locales for each row execute function privado.antes_de_guardar();
create trigger validar_logo before insert or update of logo_ruta on public.marcas_locales
  for each row execute function privado.validar_imagen_marca();
create trigger auditar after insert or update or delete on public.marcas_locales for each row execute function privado.auditar();

alter table public.marcas_locales enable row level security;
create policy marcas_locales_ver on public.marcas_locales for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy marcas_locales_crear on public.marcas_locales for insert to authenticated
  with check (privado.tiene_permiso('locales.editar', empresa_id));
create policy marcas_locales_editar on public.marcas_locales for update to authenticated
  using (privado.tiene_permiso('locales.editar', empresa_id))
  with check (privado.tiene_permiso('locales.editar', empresa_id));

revoke all on public.marcas_locales from anon;
revoke delete, truncate, update on public.marcas_locales from authenticated;
grant select, insert on public.marcas_locales to authenticated;
grant update (logo_ruta, version) on public.marcas_locales to authenticated;

-- ¿Puede subir esta imagen al bucket 'marca'? Suma marca_local/{id}/... (locales.editar en esa empresa).
create or replace function privado.puede_subir_marca(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_partes text[];
  v_empresa uuid;
begin
  if p_ruta is null or p_ruta !~ '^(empresa|local|marca_local)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$' then
    return false;
  end if;
  v_partes := string_to_array(p_ruta, '/');
  if v_partes[1] = 'empresa' then
    return privado.es_superadmin() or privado.tiene_permiso('configuracion.administrar', v_partes[2]::uuid);
  end if;
  if v_partes[1] = 'marca_local' then
    select m.empresa_id into v_empresa from public.marcas_locales m where m.id = v_partes[2]::uuid;
    return found and privado.tiene_permiso('locales.editar', v_empresa);
  end if;
  select l.empresa_id into v_empresa from public.locales l where l.id = v_partes[2]::uuid;
  return found and privado.tiene_permiso('locales.editar', v_empresa, v_partes[2]::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;
revoke all on function privado.puede_subir_marca(text) from public, anon;
grant execute on function privado.puede_subir_marca(text) to authenticated;
revoke all on function privado.preparar_marca_local() from public, anon, authenticated;
