-- =====================================================================================
-- Marca del sistema (ADR 039): nombre y logo que se ven en el ingreso, la barra, la pestaña y los mails.
-- · public.config_sistema: una sola fila. Sin sesión (pantalla de ingreso) se lee con public.marca_sistema();
--   el rol anónimo sigue sin acceso a tablas.
-- · Solo el superadministrador la cambia, con public.guardar_marca.
-- · Bucket PÚBLICO 'marca' (el logo se ve antes de ingresar). Solo PNG, JPG o WEBP de hasta 1 MB (sin SVG).
--   Ruta: sistema/{uuid}.{ext}. Lo sube solo el superadministrador; no se reemplaza ni se borra.
-- · El dominio (link) NO se cambia desde el panel.
-- =====================================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create table public.config_sistema (
  id              uuid primary key default gen_random_uuid(),
  unica           boolean not null default true unique check (unica), -- una sola fila
  nombre          text not null default 'Mantenimiento Gior' check (length(trim(nombre)) between 2 and 40),
  logo_ruta       text check (logo_ruta is null or logo_ruta ~ '^sistema/[0-9a-f-]{36}\.(png|jpg|webp)$'),
  version         integer not null default 1,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
insert into public.config_sistema default values;

create trigger auditar after insert or update or delete on public.config_sistema
  for each row execute function privado.auditar();
create trigger no_se_borra before delete on public.config_sistema
  for each row execute function privado.impedir_cambios();

alter table public.config_sistema enable row level security;
create policy config_sistema_ver on public.config_sistema for select to authenticated using (true);
revoke all on public.config_sistema from anon, authenticated;
grant select on public.config_sistema to authenticated;

-- Nombre, logo y versión para cualquiera (también sin sesión).
create or replace function public.marca_sistema()
returns table (nombre text, logo_ruta text, version integer)
language sql stable security definer
set search_path = ''
as $$ select c.nombre, c.logo_ruta, c.version from public.config_sistema c where c.unica; $$;
revoke all on function public.marca_sistema() from public;
grant execute on function public.marca_sistema() to anon, authenticated;

create or replace function public.guardar_marca(p_nombre text, p_logo_ruta text, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  c public.config_sistema;
begin
  if not privado.es_superadmin() then
    raise exception 'Solo el superadministrador cambia la marca.' using errcode = '42501';
  end if;
  select * into c from public.config_sistema where unica for update;
  if c.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if p_logo_ruta is not null and p_logo_ruta is distinct from c.logo_ruta and not exists (
       select 1 from storage.objects o where o.bucket_id = 'marca' and o.name = p_logo_ruta) then
    raise exception 'Primero subí el logo.' using errcode = '22023';
  end if;
  update public.config_sistema
     set nombre = trim(p_nombre), logo_ruta = p_logo_ruta, version = c.version + 1,
         actualizado_en = now(), actualizado_por = auth.uid()
   where unica
  returning version into c.version;
  return c.version;
end;
$$;
revoke all on function public.guardar_marca(text, text, integer) from public, anon;
grant execute on function public.guardar_marca(text, text, integer) to authenticated;

-- Storage: el logo del sistema lo sube solo el superadministrador (se ve público por el bucket).
create policy gior_marca_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'marca' and name ~ '^sistema/[0-9a-f-]{36}\.(png|jpg|webp)$' and privado.es_superadmin());
