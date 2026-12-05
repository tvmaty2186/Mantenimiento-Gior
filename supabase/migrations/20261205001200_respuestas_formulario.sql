-- =====================================================================================
-- Respuestas de formularios en las OT (doc 05 §4, RF-FRM, ADR 019).
-- · respuestas_formulario: una respuesta por formulario de la OT (ot_formularios), atada a la
--   versión publicada que se fijó al crear la OT. Estados: borrador → enviada.
-- · Solo un técnico asignado, con la OT en curso, guarda o envía (public.guardar_respuesta_formulario).
--   Los valores se validan en el servidor con @gior/shared (validarRespuesta, ADR 013); la base
--   controla quién, cuándo, el tamaño y que sea un objeto JSON.
-- · Una respuesta enviada no se modifica. Si la OT se devuelve, sus respuestas vuelven a borrador
--   (queda en auditoría) para que el técnico corrija.
-- · No se puede finalizar una OT con formularios sin enviar.
-- =====================================================================================

create type public.estado_respuesta as enum ('borrador', 'enviada');

create table public.respuestas_formulario (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null references public.empresas (id),
  ot_id                 uuid not null references public.ordenes_trabajo (id) on delete cascade,
  ot_formulario_id      uuid not null unique references public.ot_formularios (id) on delete cascade,
  formulario_version_id uuid not null references public.formulario_versiones (id),
  valores               jsonb not null default '{}'::jsonb
                        check (jsonb_typeof(valores) = 'object' and pg_column_size(valores) <= 262144),
  no_conforme           boolean not null default false,
  campos_no_conformes   text[] not null default '{}' check (cardinality(campos_no_conformes) <= 500),
  estado                public.estado_respuesta not null default 'borrador',
  enviada_en            timestamptz,
  enviada_por           uuid,
  version               integer not null default 1,
  creado_en             timestamptz not null default now(),
  creado_por            uuid,
  actualizado_en        timestamptz not null default now(),
  actualizado_por       uuid
);
create index respuestas_ot_idx on public.respuestas_formulario (ot_id);

-- -------------------------------------------------------------------------------------
-- Reglas
-- -------------------------------------------------------------------------------------

-- Coherencia con la OT y su formulario; una enviada no cambia (salvo al devolver la OT).
create or replace function privado.validar_respuesta()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_of public.ot_formularios;
begin
  select * into v_of from public.ot_formularios where id = new.ot_formulario_id;
  if v_of.id is null or v_of.ot_id <> new.ot_id or v_of.empresa_id <> new.empresa_id
     or v_of.formulario_version_id <> new.formulario_version_id then
    raise exception 'La respuesta no corresponde a ese formulario de la OT.' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    if new.ot_id is distinct from old.ot_id or new.ot_formulario_id is distinct from old.ot_formulario_id
       or new.empresa_id is distinct from old.empresa_id then
      raise exception 'La OT y el formulario de una respuesta no se pueden cambiar.' using errcode = '42501';
    end if;
    if old.estado = 'enviada' and coalesce(current_setting('app.reabrir_respuesta', true), '') <> 'si' then
      raise exception 'Una respuesta enviada ya no se puede modificar.' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

-- Al finalizar la OT, todos sus formularios tienen que estar enviados.
create or replace function privado.exigir_formularios_enviados()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado = 'finalizada' and old.estado is distinct from 'finalizada' and exists (
       select 1 from public.ot_formularios f
        where f.ot_id = new.id
          and not exists (select 1 from public.respuestas_formulario r
                           where r.ot_formulario_id = f.id and r.estado = 'enviada')) then
    raise exception 'Completá y enviá los formularios de la OT antes de finalizarla.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- Al devolver la OT, sus respuestas vuelven a borrador para corregirlas.
create or replace function privado.reabrir_respuestas_ot()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado = 'devuelta' and old.estado is distinct from 'devuelta' then
    perform set_config('app.reabrir_respuesta', 'si', true);
    update public.respuestas_formulario r
       set estado = 'borrador', enviada_en = null, enviada_por = null, version = r.version
     where r.ot_id = new.id and r.estado = 'enviada';
    perform set_config('app.reabrir_respuesta', '', true);
  end if;
  return null;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Guardar o enviar (técnico asignado, OT en curso)
-- -------------------------------------------------------------------------------------

create or replace function public.guardar_respuesta_formulario(
  p_ot_formulario       uuid,
  p_valores             jsonb,
  p_no_conforme         boolean,
  p_campos_no_conformes text[],
  p_enviar              boolean,
  p_version             integer default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_of  public.ot_formularios;
  v_ot  public.ordenes_trabajo;
  v_r   public.respuestas_formulario;
begin
  select * into v_of from public.ot_formularios where id = p_ot_formulario;
  if v_of.id is null or not privado.puede_en_ot('ordenes.ver', v_of.ot_id) then
    raise exception 'No tenés permiso para completar este formulario.' using errcode = '42501';
  end if;
  select * into v_ot from public.ordenes_trabajo where id = v_of.ot_id for update;
  if privado.asignado_a_ot(v_ot.id) is null or not privado.puede_en_ot('ordenes.ejecutar', v_ot.id) then
    raise exception 'Solo un técnico asignado puede completar los formularios de la OT.' using errcode = '42501';
  end if;
  if v_ot.estado <> 'en_curso' then
    raise exception 'Los formularios se completan con la OT en curso.' using errcode = '22023';
  end if;
  if p_valores is null or jsonb_typeof(p_valores) <> 'object' then
    raise exception 'Los valores del formulario no son válidos.' using errcode = '22023';
  end if;

  select * into v_r from public.respuestas_formulario where ot_formulario_id = p_ot_formulario for update;
  if v_r.id is null then
    if p_version is not null then
      raise exception 'El formulario fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
    end if;
    insert into public.respuestas_formulario
      (empresa_id, ot_id, ot_formulario_id, formulario_version_id, valores, no_conforme, campos_no_conformes,
       estado, enviada_en, enviada_por)
    values
      (v_of.empresa_id, v_of.ot_id, v_of.id, v_of.formulario_version_id, p_valores, coalesce(p_no_conforme, false),
       coalesce(p_campos_no_conformes, '{}'),
       case when p_enviar then 'enviada'::public.estado_respuesta else 'borrador' end,
       case when p_enviar then now() end, case when p_enviar then auth.uid() end)
    returning * into v_r;
    if p_enviar then
      perform privado.emitir_evento('formulario.enviado', 'respuestas_formulario', v_r.id, v_of.empresa_id,
        jsonb_build_object('ot', v_of.ot_id, 'no_conforme', coalesce(p_no_conforme, false)));
    end if;
    return v_r.version;
  end if;

  if v_r.estado = 'enviada' then
    raise exception 'Este formulario ya se envió.' using errcode = '22023';
  end if;
  if p_version is null or v_r.version <> p_version then
    raise exception 'El formulario fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  update public.respuestas_formulario
     set valores = p_valores,
         no_conforme = coalesce(p_no_conforme, false),
         campos_no_conformes = coalesce(p_campos_no_conformes, '{}'),
         estado = case when p_enviar then 'enviada'::public.estado_respuesta else 'borrador' end,
         enviada_en = case when p_enviar then now() end,
         enviada_por = case when p_enviar then auth.uid() end,
         version = p_version
   where id = v_r.id
  returning version into v_r.version;
  if p_enviar then
    perform privado.emitir_evento('formulario.enviado', 'respuestas_formulario', v_r.id, v_of.empresa_id,
      jsonb_build_object('ot', v_of.ot_id, 'no_conforme', coalesce(p_no_conforme, false)));
  end if;
  return v_r.version;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers, RLS y permisos
-- -------------------------------------------------------------------------------------

create trigger antes_de_guardar before insert or update on public.respuestas_formulario
  for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.respuestas_formulario
  for each row execute function privado.validar_respuesta();
create trigger auditar after insert or update or delete on public.respuestas_formulario
  for each row execute function privado.auditar();

create trigger exigir_formularios before update of estado on public.ordenes_trabajo
  for each row execute function privado.exigir_formularios_enviados();
create trigger reabrir_respuestas after update of estado on public.ordenes_trabajo
  for each row execute function privado.reabrir_respuestas_ot();

alter table public.respuestas_formulario enable row level security;
create policy respuestas_ver on public.respuestas_formulario for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id));

revoke all on public.respuestas_formulario from anon, authenticated;
grant select on public.respuestas_formulario to authenticated;

revoke all on function public.guardar_respuesta_formulario(uuid, jsonb, boolean, text[], boolean, integer) from public, anon;
grant execute on function public.guardar_respuesta_formulario(uuid, jsonb, boolean, text[], boolean, integer) to authenticated;
revoke all on function privado.validar_respuesta() from public;
revoke all on function privado.exigir_formularios_enviados() from public;
revoke all on function privado.reabrir_respuestas_ot() from public;
