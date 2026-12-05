-- =====================================================================================
-- Fase 2 – Órdenes de trabajo (OT) correctivas manuales (doc 05 §5, doc 07 §1, ADR 014).
-- · ordenes_trabajo: datos editables; el ESTADO solo cambia con public.cambiar_estado_ot().
-- · ot_equipos / ot_formularios: qué equipos y qué formularios (versión publicada) incluye la OT.
-- · ot_tecnicos: asignación, solo con public.asignar_tecnicos_ot().
-- · ot_historial (inmutable) y ot_comentarios (solo se agregan).
-- Alcance "propio" de ordenes.*: la persona es técnica asignada a la OT.
-- =====================================================================================

create type public.estado_ot as enum
  ('nueva', 'asignada', 'en_curso', 'pausada', 'finalizada', 'validada', 'devuelta', 'cancelada');
create type public.tipo_ot as enum ('preventiva', 'correctiva');
create type public.origen_ot as enum ('manual', 'plan', 'ticket', 'no_conformidad');
create type public.prioridad_ot as enum ('baja', 'media', 'alta', 'urgente');

create table public.ordenes_trabajo (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null references public.empresas (id),
  numero           bigint not null,
  tipo             public.tipo_ot not null default 'correctiva',
  origen           public.origen_ot not null default 'manual',
  local_id         uuid not null references public.locales (id),
  area_gestion_id  uuid references public.areas_gestion (id),
  prioridad        public.prioridad_ot not null default 'media',
  titulo           text not null check (length(trim(titulo)) between 1 and 120),
  descripcion      text check (descripcion is null or length(descripcion) <= 4000),
  estado           public.estado_ot not null default 'nueva',
  programada_para  timestamptz,
  vence_en         timestamptz,
  iniciada_en      timestamptz,
  finalizada_en    timestamptz,
  validada_en      timestamptz,
  validada_por     uuid,
  version          integer not null default 1,
  creado_en        timestamptz not null default now(),
  creado_por       uuid,
  actualizado_en   timestamptz not null default now(),
  actualizado_por  uuid,
  unique (empresa_id, numero)
);
create index ordenes_empresa_estado_idx on public.ordenes_trabajo (empresa_id, estado, programada_para);
create index ordenes_local_idx on public.ordenes_trabajo (local_id);

create table public.ot_equipos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  ot_id       uuid not null references public.ordenes_trabajo (id) on delete cascade,
  equipo_id   uuid not null references public.equipos (id),
  creado_en   timestamptz not null default now(),
  creado_por  uuid,
  unique (ot_id, equipo_id)
);
create index ot_equipos_equipo_idx on public.ot_equipos (equipo_id);

create table public.ot_formularios (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null references public.empresas (id),
  ot_id                 uuid not null references public.ordenes_trabajo (id) on delete cascade,
  formulario_id         uuid not null references public.formularios (id),
  formulario_version_id uuid not null references public.formulario_versiones (id),
  creado_en             timestamptz not null default now(),
  creado_por            uuid,
  unique (ot_id, formulario_id)
);

create table public.ot_tecnicos (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  ot_id       uuid not null references public.ordenes_trabajo (id) on delete cascade,
  usuario_id  uuid not null references public.usuarios (id),
  principal   boolean not null default false,
  creado_en   timestamptz not null default now(),
  creado_por  uuid,
  unique (ot_id, usuario_id)
);
create index ot_tecnicos_usuario_idx on public.ot_tecnicos (usuario_id);
create unique index ot_tecnicos_un_principal on public.ot_tecnicos (ot_id) where principal;

create table public.ot_historial (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  ot_id           uuid not null references public.ordenes_trabajo (id),
  estado_anterior public.estado_ot,
  estado_nuevo    public.estado_ot not null,
  motivo          text check (motivo is null or length(motivo) <= 500),
  creado_en       timestamptz not null default now(),
  creado_por      uuid
);
create index ot_historial_ot_idx on public.ot_historial (ot_id, creado_en);

create table public.ot_comentarios (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  ot_id       uuid not null references public.ordenes_trabajo (id),
  texto       text not null check (length(trim(texto)) between 1 and 2000),
  interno     boolean not null default false,
  creado_en   timestamptz not null default now(),
  creado_por  uuid
);
create index ot_comentarios_ot_idx on public.ot_comentarios (ot_id, creado_en);

-- -------------------------------------------------------------------------------------
-- Ayudas de permisos
-- -------------------------------------------------------------------------------------

-- Devuelve el usuario actual si está asignado a la OT (para el alcance "propio"); si no, null.
create or replace function privado.asignado_a_ot(p_ot uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() where exists (
    select 1 from public.ot_tecnicos t where t.ot_id = p_ot and t.usuario_id = auth.uid());
$$;

-- ¿El usuario actual tiene el permiso sobre esta OT (empresa, local de la OT o asignado)?
create or replace function privado.puede_en_ot(p_permiso text, p_ot uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select privado.tiene_permiso(p_permiso, o.empresa_id, o.local_id, privado.asignado_a_ot(o.id))
    from public.ordenes_trabajo o where o.id = p_ot), false);
$$;

-- ¿Ese usuario puede ejecutar OTs en la empresa? (miembro activo con ordenes.ejecutar)
create or replace function privado.es_tecnico(p_usuario uuid, p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles r         on r.id = m.rol_id and r.activo
    join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = 'ordenes.ejecutar'
    where m.usuario_id = p_usuario and m.empresa_id = p_empresa and m.activo);
$$;

-- -------------------------------------------------------------------------------------
-- Reglas al guardar
-- -------------------------------------------------------------------------------------
create or replace function privado.validar_orden()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Lo calcula el servidor: número correlativo, estado inicial y origen manual.
    new.numero := privado.siguiente_numero(new.empresa_id, 'ot');
    new.estado := 'nueva';
    new.origen := 'manual';
    new.iniciada_en := null;
    new.finalizada_en := null;
    new.validada_en := null;
    new.validada_por := null;
  else
    if new.empresa_id is distinct from old.empresa_id or new.numero is distinct from old.numero
       or new.local_id is distinct from old.local_id then
      raise exception 'La empresa, el número y el local de una OT no se pueden cambiar.' using errcode = '42501';
    end if;
    -- El estado solo cambia dentro de cambiar_estado_ot / asignar_tecnicos_ot.
    if new.estado is distinct from old.estado and coalesce(current_setting('app.cambio_estado_ot', true), '') <> 'si' then
      raise exception 'El estado de una OT se cambia con las acciones de la orden.' using errcode = '42501';
    end if;
    if old.estado in ('validada', 'cancelada')
       and coalesce(current_setting('app.cambio_estado_ot', true), '') <> 'si' then
      raise exception 'Una OT validada o cancelada ya no se puede modificar.' using errcode = '22023';
    end if;
  end if;
  if not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa de la OT.' using errcode = '23514', hint = 'local_otra_empresa';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'El área no pertenece a la empresa de la OT.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;
  if new.vence_en is not null and new.vence_en < new.creado_en - interval '1 minute' then
    raise exception 'El vencimiento no puede ser anterior a la creación de la OT.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Equipos y formularios: misma empresa, equipo del mismo local, formulario publicado (se fija la versión).
create or replace function privado.validar_vinculo_ot()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot public.ordenes_trabajo;
begin
  select * into v_ot from public.ordenes_trabajo where id = coalesce(new.ot_id, old.ot_id);
  if tg_op = 'DELETE' then
    if v_ot.estado not in ('nueva', 'asignada') then
      raise exception 'Solo se puede cambiar una OT que todavía no empezó.' using errcode = '22023';
    end if;
    return old;
  end if;
  if v_ot.empresa_id is distinct from new.empresa_id then
    raise exception 'La OT no pertenece a esa empresa.' using errcode = '23514';
  end if;
  if v_ot.estado not in ('nueva', 'asignada') then
    raise exception 'Solo se puede cambiar una OT que todavía no empezó.' using errcode = '22023';
  end if;
  if tg_table_name = 'ot_equipos' then
    if not exists (select 1 from public.equipos e
                   where e.id = new.equipo_id and e.empresa_id = v_ot.empresa_id and e.local_id = v_ot.local_id) then
      raise exception 'El equipo no está en el local de la OT.' using errcode = '23514', hint = 'equipo_otro_local';
    end if;
  else
    select v.id into new.formulario_version_id
    from public.formularios f
    join public.formulario_versiones v on v.formulario_id = f.id and v.numero = f.version_publicada
    where f.id = new.formulario_id and f.empresa_id = v_ot.empresa_id and f.estado = 'publicado';
    if new.formulario_version_id is null then
      raise exception 'Solo se pueden usar formularios publicados de la empresa.' using errcode = '23514',
        hint = 'formulario_no_publicado';
    end if;
  end if;
  return new;
end;
$$;

-- Al crear la OT: primer registro del historial y evento (lo escribe el servidor, no el cliente).
create or replace function privado.ot_creada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo)
    values (new.empresa_id, new.id, null, new.estado);
  perform privado.emitir_evento('ot.creada', 'ordenes_trabajo', new.id, new.empresa_id);
  return null;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Crear una OT con sus equipos y formularios en una sola operación (con los permisos de quien llama).
-- -------------------------------------------------------------------------------------
create or replace function public.crear_orden_trabajo(
  p_empresa uuid, p_local uuid, p_titulo text, p_descripcion text, p_prioridad public.prioridad_ot,
  p_area uuid, p_programada timestamptz, p_vence timestamptz, p_equipos uuid[], p_formularios uuid[])
returns uuid
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id,
                                      programada_para, vence_en)
  values (p_empresa, p_local, p_titulo, p_descripcion, p_prioridad, p_area, p_programada, p_vence)
  returning id into v_id;
  insert into public.ot_equipos (empresa_id, ot_id, equipo_id)
    select p_empresa, v_id, e from unnest(coalesce(p_equipos, '{}')) as e;
  insert into public.ot_formularios (empresa_id, ot_id, formulario_id, formulario_version_id)
    select p_empresa, v_id, f, f from unnest(coalesce(p_formularios, '{}')) as f; -- la versión la fija el trigger
  return v_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Asignar técnicos (reemplaza la lista). nueva → asignada; con la lista vacía vuelve a nueva.
-- -------------------------------------------------------------------------------------
create or replace function public.asignar_tecnicos_ot(p_ot uuid, p_tecnicos uuid[], p_principal uuid, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot     public.ordenes_trabajo;
  v_nuevo  public.estado_ot;
  v_lista  uuid[] := coalesce((select array_agg(distinct t) from unnest(p_tecnicos) t where t is not null), '{}');
  v_tec    uuid;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or not privado.tiene_permiso('ordenes.asignar', v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para asignar técnicos a esta OT.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v_ot.estado not in ('nueva', 'asignada', 'pausada', 'devuelta') then
    raise exception 'En este estado no se pueden cambiar los técnicos.' using errcode = '22023';
  end if;
  if v_ot.estado in ('pausada', 'devuelta') and cardinality(v_lista) = 0 then
    raise exception 'Una OT empezada tiene que tener al menos un técnico.' using errcode = '22023';
  end if;
  foreach v_tec in array v_lista loop
    if not privado.es_tecnico(v_tec, v_ot.empresa_id) then
      raise exception 'Una de las personas elegidas no puede ejecutar órdenes en esta empresa.' using errcode = '23514',
        hint = 'no_es_tecnico';
    end if;
  end loop;
  if p_principal is not null and not (p_principal = any (v_lista)) then
    raise exception 'El técnico principal tiene que estar entre los asignados.' using errcode = '22023';
  end if;

  delete from public.ot_tecnicos where ot_id = p_ot and not (usuario_id = any (v_lista));
  update public.ot_tecnicos set principal = false where ot_id = p_ot and principal;
  insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
    select v_ot.empresa_id, p_ot, t, t = coalesce(p_principal, v_lista[1]) from unnest(v_lista) t
  on conflict (ot_id, usuario_id) do update set principal = excluded.principal;

  v_nuevo := case
    when v_ot.estado = 'nueva' and cardinality(v_lista) > 0 then 'asignada'
    when v_ot.estado = 'asignada' and cardinality(v_lista) = 0 then 'nueva'
    else v_ot.estado end;
  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo set estado = v_nuevo, version = p_version where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  if v_nuevo <> v_ot.estado then
    insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo)
      values (v_ot.empresa_id, p_ot, v_ot.estado, v_nuevo);
  end if;
  perform privado.emitir_evento('ot.tecnicos_asignados', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('tecnicos', to_jsonb(v_lista)));
  return p_version + 1;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Cambiar el estado (doc 07 §1). Devuelve la nueva versión de la OT.
-- Fase 3: iniciar y finalizar exigirán además el sello de ubicación desde la app.
-- -------------------------------------------------------------------------------------
create or replace function public.cambiar_estado_ot(p_ot uuid, p_estado public.estado_ot, p_motivo text, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot       public.ordenes_trabajo;
  v_motivo   text := nullif(trim(coalesce(p_motivo, '')), '');
  v_asignado boolean;
  v_permiso  text;
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or not privado.puede_en_ot('ordenes.ver', p_ot) then
    raise exception 'No tenés permiso para cambiar esta OT.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  v_asignado := privado.asignado_a_ot(p_ot) is not null;

  -- Transiciones permitidas y permiso que exige cada una.
  v_permiso := case
    when v_ot.estado in ('asignada', 'pausada', 'devuelta') and p_estado = 'en_curso' then 'ordenes.ejecutar'
    when v_ot.estado = 'en_curso' and p_estado in ('pausada', 'finalizada') then 'ordenes.ejecutar'
    when v_ot.estado = 'finalizada' and p_estado in ('validada', 'devuelta') then 'ordenes.validar'
    when v_ot.estado in ('nueva', 'asignada') and p_estado = 'cancelada' then 'ordenes.crear'
    else null end;
  if v_permiso is null then
    raise exception 'No se puede pasar una OT de "%" a "%".', v_ot.estado, p_estado using errcode = '22023';
  end if;
  if v_permiso = 'ordenes.ejecutar' then
    -- Ejecutar: solo un técnico asignado, aunque su rol tenga alcance de empresa.
    if not v_asignado or not privado.puede_en_ot('ordenes.ejecutar', p_ot) then
      raise exception 'Solo un técnico asignado puede ejecutar esta OT.' using errcode = '42501';
    end if;
  elsif not privado.tiene_permiso(v_permiso, v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para hacer este cambio en la OT.' using errcode = '42501';
  end if;
  if p_estado in ('pausada', 'devuelta', 'cancelada') and (v_motivo is null or length(v_motivo) < 3) then
    raise exception 'Contá el motivo (al menos 3 letras).' using errcode = '22023';
  end if;
  if length(v_motivo) > 500 then
    raise exception 'El motivo puede tener hasta 500 caracteres.' using errcode = '22023';
  end if;

  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo
     set estado        = p_estado,
         iniciada_en   = case when p_estado = 'en_curso' then coalesce(iniciada_en, now()) else iniciada_en end,
         finalizada_en = case when p_estado = 'finalizada' then now()
                              when p_estado = 'devuelta' then null else finalizada_en end,
         validada_en   = case when p_estado = 'validada' then now() else validada_en end,
         validada_por  = case when p_estado = 'validada' then auth.uid() else validada_por end,
         version       = p_version
   where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);

  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo, motivo)
    values (v_ot.empresa_id, p_ot, v_ot.estado, p_estado, v_motivo);
  perform privado.emitir_evento('ot.estado_cambiado', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('de', v_ot.estado, 'a', p_estado));
  return p_version + 1;
end;
$$;

-- Técnicos que se pueden asignar y nombres de personas de la empresa (para mostrar en las OTs).
create or replace function public.tecnicos_empresa(p_empresa uuid)
returns table (id uuid, nombre text)
language sql stable security definer
set search_path = ''
as $$
  select u.id, trim(u.nombre || ' ' || u.apellido)
  from public.usuarios u
  where privado.tiene_permiso('ordenes.ver', p_empresa)
    and privado.es_tecnico(u.id, p_empresa)
  order by 2;
$$;

create or replace function public.nombres_usuarios(p_empresa uuid, p_ids uuid[])
returns table (id uuid, nombre text)
language sql stable security definer
set search_path = ''
as $$
  select u.id, trim(u.nombre || ' ' || u.apellido)
  from public.usuarios u
  join public.membresias m on m.usuario_id = u.id and m.empresa_id = p_empresa
  where privado.es_miembro(p_empresa) and u.id = any (p_ids);
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger antes_de_guardar before insert or update on public.ordenes_trabajo for each row execute function privado.antes_de_guardar();
create trigger validar          before insert or update on public.ordenes_trabajo for each row execute function privado.validar_orden();
create trigger historial_inicial after insert on public.ordenes_trabajo for each row execute function privado.ot_creada();
create trigger validar before insert or delete on public.ot_equipos     for each row execute function privado.validar_vinculo_ot();
create trigger validar before insert or delete on public.ot_formularios for each row execute function privado.validar_vinculo_ot();

create trigger completar_creador before insert on public.ot_equipos     for each row execute function privado.antes_de_guardar();
create trigger completar_creador before insert on public.ot_formularios for each row execute function privado.antes_de_guardar();
create trigger completar_creador before insert on public.ot_tecnicos    for each row execute function privado.antes_de_guardar();
create trigger completar_creador before insert on public.ot_historial   for each row execute function privado.antes_de_guardar();
create trigger completar_creador before insert on public.ot_comentarios for each row execute function privado.antes_de_guardar();

create trigger auditar after insert or update or delete on public.ordenes_trabajo for each row execute function privado.auditar();
create trigger auditar after insert or delete on public.ot_equipos      for each row execute function privado.auditar();
create trigger auditar after insert or delete on public.ot_formularios  for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.ot_tecnicos for each row execute function privado.auditar();
create trigger auditar after insert on public.ot_historial   for each row execute function privado.auditar();
create trigger auditar after insert on public.ot_comentarios for each row execute function privado.auditar();

create trigger inmutable before update or delete on public.ot_historial   for each row execute function privado.impedir_cambios();
create trigger inmutable before update or delete on public.ot_comentarios for each row execute function privado.impedir_cambios();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.ordenes_trabajo enable row level security;
alter table public.ot_equipos      enable row level security;
alter table public.ot_formularios  enable row level security;
alter table public.ot_tecnicos     enable row level security;
alter table public.ot_historial    enable row level security;
alter table public.ot_comentarios  enable row level security;

create policy ordenes_ver on public.ordenes_trabajo for select to authenticated
  using (privado.tiene_permiso('ordenes.ver', empresa_id, local_id, privado.asignado_a_ot(id)));
create policy ordenes_crear on public.ordenes_trabajo for insert to authenticated
  with check (privado.tiene_permiso('ordenes.crear', empresa_id, local_id));
create policy ordenes_editar on public.ordenes_trabajo for update to authenticated
  using (privado.tiene_permiso('ordenes.crear', empresa_id, local_id))
  with check (privado.tiene_permiso('ordenes.crear', empresa_id, local_id));

-- Tablas vinculadas: se ven si se ve la OT; se cambian con ordenes.crear sobre la OT.
create policy ot_equipos_ver on public.ot_equipos for select to authenticated using (privado.puede_en_ot('ordenes.ver', ot_id));
create policy ot_equipos_crear on public.ot_equipos for insert to authenticated with check (privado.puede_en_ot('ordenes.crear', ot_id));
create policy ot_equipos_quitar on public.ot_equipos for delete to authenticated using (privado.puede_en_ot('ordenes.crear', ot_id));

create policy ot_formularios_ver on public.ot_formularios for select to authenticated using (privado.puede_en_ot('ordenes.ver', ot_id));
create policy ot_formularios_crear on public.ot_formularios for insert to authenticated with check (privado.puede_en_ot('ordenes.crear', ot_id));
create policy ot_formularios_quitar on public.ot_formularios for delete to authenticated using (privado.puede_en_ot('ordenes.crear', ot_id));

create policy ot_tecnicos_ver on public.ot_tecnicos for select to authenticated using (privado.puede_en_ot('ordenes.ver', ot_id));
create policy ot_historial_ver on public.ot_historial for select to authenticated using (privado.puede_en_ot('ordenes.ver', ot_id));

-- Comentarios: quien ve la OT puede comentar; los internos solo los ve quien no tiene alcance "propio".
create policy ot_comentarios_ver on public.ot_comentarios for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id)
         and (not interno or privado.tiene_permiso('ordenes.ver', empresa_id,
                (select o.local_id from public.ordenes_trabajo o where o.id = ot_id))));
create policy ot_comentarios_crear on public.ot_comentarios for insert to authenticated
  with check (privado.puede_en_ot('ordenes.ver', ot_id) and creado_por = auth.uid()
              and exists (select 1 from public.ordenes_trabajo o where o.id = ot_id and o.empresa_id = ot_comentarios.empresa_id)
              and (not interno or privado.tiene_permiso('ordenes.ver', empresa_id,
                     (select o.local_id from public.ordenes_trabajo o where o.id = ot_id))));

-- Privilegios
revoke all on public.ordenes_trabajo, public.ot_equipos, public.ot_formularios, public.ot_tecnicos,
              public.ot_historial, public.ot_comentarios from anon;
revoke insert, update, delete, truncate on public.ordenes_trabajo from authenticated;
grant insert (empresa_id, local_id, titulo, descripcion, prioridad, area_gestion_id, programada_para, vence_en, tipo)
  on public.ordenes_trabajo to authenticated;
grant update (titulo, descripcion, prioridad, area_gestion_id, programada_para, vence_en, version)
  on public.ordenes_trabajo to authenticated;
revoke update, truncate on public.ot_equipos, public.ot_formularios from authenticated;
revoke insert, update, delete, truncate on public.ot_tecnicos, public.ot_historial from authenticated;
revoke update, delete, truncate on public.ot_comentarios from authenticated;
grant insert (empresa_id, ot_id, texto, interno) on public.ot_comentarios to authenticated;

revoke all on function public.asignar_tecnicos_ot(uuid, uuid[], uuid, integer) from public, anon;
revoke all on function public.cambiar_estado_ot(uuid, public.estado_ot, text, integer) from public, anon;
revoke all on function public.crear_orden_trabajo(uuid, uuid, text, text, public.prioridad_ot, uuid, timestamptz, timestamptz, uuid[], uuid[]) from public, anon;
revoke all on function public.tecnicos_empresa(uuid) from public, anon;
revoke all on function public.nombres_usuarios(uuid, uuid[]) from public, anon;
grant execute on function public.asignar_tecnicos_ot(uuid, uuid[], uuid, integer) to authenticated;
grant execute on function public.cambiar_estado_ot(uuid, public.estado_ot, text, integer) to authenticated;
grant execute on function public.crear_orden_trabajo(uuid, uuid, text, text, public.prioridad_ot, uuid, timestamptz, timestamptz, uuid[], uuid[]) to authenticated;
grant execute on function public.tecnicos_empresa(uuid) to authenticated;
grant execute on function public.nombres_usuarios(uuid, uuid[]) to authenticated;
