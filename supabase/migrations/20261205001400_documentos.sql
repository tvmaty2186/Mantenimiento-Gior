-- =====================================================================================
-- Fase 1 – Documentos con vencimiento (doc 05, doc 08 Fase 1, ADR 022).
-- · documentos: habilitaciones, certificados, seguros, manuales... de la empresa, de un local o de un equipo,
--   con fecha de vencimiento y días de aviso. Por ahora solo los datos y un enlace opcional:
--   el archivo se sube cuando esté Storage (documento_versiones, pendiente).
-- · El estado (vigente / por vencer / vencido) se calcula al leer; no se guarda.
-- =====================================================================================

create type public.categoria_documento as enum
  ('habilitacion', 'certificado', 'seguro', 'contrato', 'manual', 'garantia', 'plano', 'otro');

create table public.documentos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  local_id        uuid references public.locales (id),
  equipo_id       uuid references public.equipos (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 120),
  categoria       public.categoria_documento not null default 'otro',
  numero          text check (numero is null or length(numero) <= 60),
  emitido_en      date,
  vence_en        date,
  aviso_dias      integer not null default 30 check (aviso_dias between 0 and 365),
  enlace          text check (enlace is null or (length(enlace) <= 500 and enlace ~ '^https://')),
  notas           text check (notas is null or length(notas) <= 2000),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  check (vence_en is null or emitido_en is null or vence_en >= emitido_en)
);
create index documentos_empresa_idx on public.documentos (empresa_id, activo, vence_en);
create index documentos_local_idx on public.documentos (local_id) where local_id is not null;
create index documentos_equipo_idx on public.documentos (equipo_id) where equipo_id is not null;

-- El equipo define el local; un documento de equipo queda en el local del equipo.
create or replace function privado.validar_documento()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de un documento no se puede cambiar.' using errcode = '42501';
  end if;
  if new.equipo_id is not null then
    select e.local_id into new.local_id
      from public.equipos e where e.id = new.equipo_id and e.empresa_id = new.empresa_id;
    if not found then
      raise exception 'El equipo no pertenece a la empresa del documento.' using errcode = '23514';
    end if;
  elsif new.local_id is not null and not exists (
       select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del documento.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger antes_de_guardar before insert or update on public.documentos
  for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.documentos
  for each row execute function privado.validar_documento();
create trigger auditar after insert or update or delete on public.documentos
  for each row execute function privado.auditar();

alter table public.documentos enable row level security;
-- Ver: con alcance de empresa ve todo; con alcance de locales, solo los de sus locales (no los de la empresa).
create policy documentos_ver on public.documentos for select to authenticated
  using (privado.tiene_permiso('documentos.ver', empresa_id, local_id)
         or privado.tiene_permiso('documentos.administrar', empresa_id));
-- Cargar y editar: documentos.subir en ese local (o en la empresa) o documentos.administrar.
create policy documentos_crear on public.documentos for insert to authenticated
  with check (privado.tiene_permiso('documentos.subir', empresa_id, local_id)
              or privado.tiene_permiso('documentos.administrar', empresa_id));
create policy documentos_editar on public.documentos for update to authenticated
  using (privado.tiene_permiso('documentos.subir', empresa_id, local_id)
         or privado.tiene_permiso('documentos.administrar', empresa_id))
  with check (privado.tiene_permiso('documentos.subir', empresa_id, local_id)
              or privado.tiene_permiso('documentos.administrar', empresa_id));

revoke all on public.documentos from anon, authenticated;
grant select on public.documentos to authenticated;
grant insert (empresa_id, local_id, equipo_id, nombre, categoria, numero, emitido_en, vence_en, aviso_dias, enlace, notas, activo)
  on public.documentos to authenticated;
grant update (local_id, equipo_id, nombre, categoria, numero, emitido_en, vence_en, aviso_dias, enlace, notas, activo, version)
  on public.documentos to authenticated;
revoke all on function privado.validar_documento() from public;
