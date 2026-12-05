-- =====================================================================================
-- Fase 2 – Formularios dinámicos versionados (ADR 005, doc 05 §4).
-- · formularios: datos generales + BORRADOR editable (jsonb).
-- · formulario_versiones: copia congelada de cada publicación (inmutable). Las respuestas apuntan a una versión.
-- La validación completa de la definición está en packages/shared/src/formularios.ts y se aplica en el servidor
-- antes de guardar; acá se controla la estructura mínima para que nada roto llegue a una versión publicada.
-- =====================================================================================

create type public.estado_formulario as enum ('borrador', 'publicado', 'archivado');

-- Estructura mínima: { secciones: [ { id, titulo, campos: [ { id, tipo, etiqueta, config } ] } ] }
create or replace function privado.definicion_formulario_valida(p jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object'
     and jsonb_typeof(p -> 'secciones') = 'array'
     and jsonb_array_length(p -> 'secciones') between 1 and 50
     and pg_column_size(p) <= 524288
     and not exists (
       select 1 from jsonb_array_elements(p -> 'secciones') s
       where jsonb_typeof(s) <> 'object'
          or jsonb_typeof(s -> 'id') <> 'string'
          or jsonb_typeof(s -> 'titulo') <> 'string'
          or jsonb_typeof(s -> 'campos') <> 'array'
          or exists (
            select 1 from jsonb_array_elements(s -> 'campos') c
            where jsonb_typeof(c) <> 'object'
               or jsonb_typeof(c -> 'id') <> 'string'
               or jsonb_typeof(c -> 'etiqueta') <> 'string'
               or jsonb_typeof(c -> 'config') <> 'object'
               or (c ->> 'tipo') not in (
                 'texto_corto', 'texto_largo', 'numero', 'fecha', 'hora', 'fecha_hora', 'lista', 'opcion_unica',
                 'opcion_multiple', 'si_no', 'checklist', 'escala', 'medicion', 'archivo', 'imagen', 'firma',
                 'ubicacion', 'qr_equipo')));
$$;

create table public.formularios (
  id                   uuid primary key default gen_random_uuid(),
  empresa_id           uuid not null references public.empresas (id),
  area_gestion_id      uuid references public.areas_gestion (id),
  nombre               text not null check (length(trim(nombre)) between 1 and 120),
  descripcion          text check (descripcion is null or length(descripcion) <= 500),
  estado               public.estado_formulario not null default 'borrador',
  borrador             jsonb not null check (privado.definicion_formulario_valida(borrador)),
  version_publicada    integer,
  cambios_sin_publicar boolean not null default true,
  version              integer not null default 1,
  creado_en            timestamptz not null default now(),
  creado_por           uuid,
  actualizado_en       timestamptz not null default now(),
  actualizado_por      uuid
);
create index formularios_empresa_idx on public.formularios (empresa_id, estado, lower(nombre));
create index formularios_area_idx on public.formularios (area_gestion_id) where area_gestion_id is not null;

create table public.formulario_versiones (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  formulario_id uuid not null references public.formularios (id),
  numero        integer not null check (numero >= 1),
  definicion    jsonb not null check (privado.definicion_formulario_valida(definicion)),
  publicada_en  timestamptz not null default now(),
  publicada_por uuid,
  unique (formulario_id, numero)
);

-- El área debe ser de la misma empresa; editar el borrador marca "cambios sin publicar".
create or replace function privado.validar_formulario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Un formulario no puede cambiar de empresa.' using errcode = '42501';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'El área no pertenece a la empresa del formulario.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;
  if tg_op = 'INSERT' then
    new.estado := 'borrador';
    new.version_publicada := null;
    new.cambios_sin_publicar := true;
  elsif new.borrador is distinct from old.borrador then
    new.cambios_sin_publicar := true;
  end if;
  return new;
end;
$$;

-- Publicar: congela el borrador como versión nueva. Exige formularios.publicar y bloqueo optimista.
create or replace function public.publicar_formulario(p_formulario uuid, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_form   public.formularios;
  v_numero integer;
begin
  select * into v_form from public.formularios where id = p_formulario for update;
  if v_form.id is null or not privado.tiene_permiso('formularios.publicar', v_form.empresa_id) then
    raise exception 'No tenés permiso para publicar este formulario.' using errcode = '42501';
  end if;
  if v_form.version <> p_version then
    raise exception 'El formulario fue modificado por otra persona. Volvé a cargarlo.'
      using errcode = '40001', hint = 'conflicto_version';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(v_form.borrador -> 'secciones') s, jsonb_array_elements(s -> 'campos') c) then
    raise exception 'No se puede publicar un formulario sin preguntas.' using errcode = '22023';
  end if;
  if v_form.version_publicada is not null and not v_form.cambios_sin_publicar and v_form.estado = 'publicado' then
    raise exception 'No hay cambios para publicar.' using errcode = '22023';
  end if;

  v_numero := coalesce(v_form.version_publicada, 0) + 1;
  insert into public.formulario_versiones (empresa_id, formulario_id, numero, definicion, publicada_por)
  values (v_form.empresa_id, v_form.id, v_numero, v_form.borrador, auth.uid());

  update public.formularios
     set estado = 'publicado', version_publicada = v_numero, cambios_sin_publicar = false, version = p_version
   where id = v_form.id;
  perform privado.emitir_evento('formulario.publicado', 'formularios', v_form.id, v_form.empresa_id,
    jsonb_build_object('numero', v_numero));
  return v_numero;
end;
$$;

-- Archivar (deja de poder usarse) o volver a activar un formulario.
create or replace function public.archivar_formulario(p_formulario uuid, p_version integer, p_archivar boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_form public.formularios;
begin
  select * into v_form from public.formularios where id = p_formulario for update;
  if v_form.id is null or not privado.tiene_permiso('formularios.publicar', v_form.empresa_id) then
    raise exception 'No tenés permiso para archivar este formulario.' using errcode = '42501';
  end if;
  if v_form.version <> p_version then
    raise exception 'El formulario fue modificado por otra persona. Volvé a cargarlo.'
      using errcode = '40001', hint = 'conflicto_version';
  end if;
  update public.formularios
     set estado = case when p_archivar then 'archivado'::public.estado_formulario
                       when version_publicada is null then 'borrador'::public.estado_formulario
                       else 'publicado'::public.estado_formulario end,
         version = p_version
   where id = v_form.id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.formularios for each row execute function privado.antes_de_guardar();
create trigger validar          before insert or update on public.formularios for each row execute function privado.validar_formulario();
create trigger auditar after insert or update or delete on public.formularios          for each row execute function privado.auditar();
create trigger auditar after insert                     on public.formulario_versiones for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.formulario_versiones for each row execute function privado.impedir_cambios();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.formularios          enable row level security;
alter table public.formulario_versiones enable row level security;

create policy formularios_ver on public.formularios for select to authenticated
  using (privado.tiene_permiso('formularios.ver', empresa_id));
create policy formularios_crear on public.formularios for insert to authenticated
  with check (privado.tiene_permiso('formularios.editar', empresa_id));
create policy formularios_editar on public.formularios for update to authenticated
  using (privado.tiene_permiso('formularios.editar', empresa_id))
  with check (privado.tiene_permiso('formularios.editar', empresa_id));

create policy versiones_ver on public.formulario_versiones for select to authenticated
  using (privado.tiene_permiso('formularios.ver', empresa_id));

-- Privilegios: sin borrar (se archiva); estado y versiones solo por las funciones de publicar/archivar.
revoke all on public.formularios, public.formulario_versiones from anon;
revoke delete, truncate on public.formularios from authenticated;
revoke insert, update, delete, truncate on public.formulario_versiones from authenticated;
revoke update on public.formularios from authenticated;
grant update (nombre, descripcion, area_gestion_id, borrador, version) on public.formularios to authenticated;
revoke insert on public.formularios from authenticated;
grant insert (empresa_id, nombre, descripcion, area_gestion_id, borrador) on public.formularios to authenticated;

revoke all on function public.publicar_formulario(uuid, integer) from public, anon;
revoke all on function public.archivar_formulario(uuid, integer, boolean) from public, anon;
grant execute on function public.publicar_formulario(uuid, integer) to authenticated;
grant execute on function public.archivar_formulario(uuid, integer, boolean) to authenticated;
