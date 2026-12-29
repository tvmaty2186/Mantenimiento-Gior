-- =====================================================================================
-- ADR 164 – Proveedores (pedido del dueño, 29/12).
--
--   · public.proveedores y proveedor_especialidades: la lista de la empresa (permiso proveedores.administrar), con las
--     mismas especialidades que los técnicos (areas_gestion). Se guardan con guardar_proveedor().
--   · proveedores.para_supervisor: habilitado para que lo asigne quien tiene proveedores.asignar solo en sus locales
--     (Supervisor regional). Con alcance empresa se asigna cualquiera activo.
--   · public.ot_proveedores: qué proveedor hace cada OT (uno por vez) y los anteriores. Solo por asignar_proveedor_ot().
--   · terminar_proveedor_ot(): el proveedor no usa la app, así que el trabajo terminado lo registra quien lo asigna. No pide
--     los formularios del técnico; la OT queda finalizada, para validar como siempre.
--   · asignar_tecnicos_ot() pasa a tener en cuenta al proveedor en 20261229000300.
-- =====================================================================================

create table public.proveedores (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(btrim(nombre)) between 1 and 80),
  telefono        text not null check (length(btrim(telefono)) <= 30 and length(regexp_replace(telefono, '\D', '', 'g')) >= 6),
  notas           text check (notas is null or length(notas) <= 500),
  para_supervisor boolean not null default false,
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
create unique index proveedores_nombre_uq on public.proveedores (empresa_id, lower(btrim(nombre)));

create table public.proveedor_especialidades (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  proveedor_id    uuid not null references public.proveedores (id),
  area_gestion_id uuid not null references public.areas_gestion (id),
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  unique (proveedor_id, area_gestion_id)
);
create index proveedor_especialidades_area_idx on public.proveedor_especialidades (area_gestion_id);

create table public.ot_proveedores (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  ot_id        uuid not null references public.ordenes_trabajo (id),
  proveedor_id uuid not null references public.proveedores (id),
  -- El nombre queda copiado: lo ve quien ve la OT aunque no pueda ver la lista de proveedores.
  nombre       text not null,
  motivo       text check (motivo is null or length(motivo) <= 300),
  quitado_en   timestamptz,
  quitado_por  uuid,
  creado_en    timestamptz not null default now(),
  creado_por   uuid default auth.uid()
);
create unique index ot_proveedores_uno_uq on public.ot_proveedores (ot_id) where quitado_en is null;
create index ot_proveedores_ot_idx on public.ot_proveedores (ot_id, creado_en);
create index ot_proveedores_proveedor_idx on public.ot_proveedores (proveedor_id);

create trigger antes_de_guardar before insert or update on public.proveedores for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.proveedores for each row execute function privado.auditar();
create trigger auditar after insert or delete on public.proveedor_especialidades for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.ot_proveedores for each row execute function privado.auditar();

-- ¿Quien está conectado asigna proveedores solo en sus locales?
create or replace function privado.asigna_proveedor_en_sus_locales(p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(privado.alcance_actual('proveedores.asignar', p_empresa) = 'locales_asignados', false);
$$;

alter table public.proveedores enable row level security;
alter table public.proveedor_especialidades enable row level security;
alter table public.ot_proveedores enable row level security;
create policy proveedores_ver on public.proveedores for select to authenticated
  using (privado.tiene_permiso('proveedores.administrar', empresa_id)
      or privado.tiene_permiso('proveedores.asignar', empresa_id)
      or (para_supervisor and activo and privado.asigna_proveedor_en_sus_locales(empresa_id)));
create policy proveedor_especialidades_ver on public.proveedor_especialidades for select to authenticated
  using (exists (select 1 from public.proveedores p where p.id = proveedor_id));
create policy ot_proveedores_ver on public.ot_proveedores for select to authenticated
  using (privado.puede_en_ot('ordenes.ver', ot_id));

revoke all on public.proveedores, public.proveedor_especialidades, public.ot_proveedores from anon, authenticated;
grant select on public.proveedores, public.proveedor_especialidades, public.ot_proveedores to authenticated;

-- -------------------------------------------------------------------------------------
-- Agregar (p_id null) o cambiar un proveedor con sus especialidades
-- -------------------------------------------------------------------------------------
create or replace function public.guardar_proveedor(
  p_empresa uuid, p_id uuid, p_nombre text, p_telefono text, p_notas text, p_especialidades uuid[],
  p_para_supervisor boolean, p_activo boolean, p_version integer)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id     uuid := p_id;
  v_p      public.proveedores;
  v_esp    uuid[] := coalesce((select array_agg(distinct e) from unnest(p_especialidades) e where e is not null), '{}');
begin
  if not privado.tiene_permiso('proveedores.administrar', p_empresa) then
    raise exception 'No tenés permiso para cargar proveedores.' using errcode = '42501';
  end if;
  if cardinality(v_esp) = 0 then
    raise exception 'Elegí al menos una especialidad.' using errcode = '22023';
  end if;
  if (select count(*) from public.areas_gestion a where a.id = any (v_esp) and a.empresa_id = p_empresa) <> cardinality(v_esp) then
    raise exception 'Una de las especialidades no es de la empresa.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.proveedores (empresa_id, nombre, telefono, notas, para_supervisor, activo)
    values (p_empresa, btrim(p_nombre), btrim(p_telefono), nullif(btrim(coalesce(p_notas, '')), ''),
            coalesce(p_para_supervisor, false), coalesce(p_activo, true))
    returning id into v_id;
  else
    select * into v_p from public.proveedores where id = p_id and empresa_id = p_empresa for update;
    if v_p.id is null then
      raise exception 'No encontramos ese proveedor.' using errcode = '42501';
    end if;
    if v_p.version is distinct from p_version then
      raise exception 'El proveedor fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
    end if;
    update public.proveedores
       set nombre = btrim(p_nombre), telefono = btrim(p_telefono), notas = nullif(btrim(coalesce(p_notas, '')), ''),
           para_supervisor = coalesce(p_para_supervisor, false), activo = coalesce(p_activo, true), version = p_version
     where id = p_id;
  end if;
  delete from public.proveedor_especialidades where proveedor_id = v_id and not (area_gestion_id = any (v_esp));
  insert into public.proveedor_especialidades (empresa_id, proveedor_id, area_gestion_id)
    select p_empresa, v_id, e from unnest(v_esp) e
  on conflict (proveedor_id, area_gestion_id) do nothing;
  return v_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Asignar, cambiar o quitar (p_proveedor null) el proveedor de una OT. Devuelve la nueva versión de la OT.
-- Los técnicos que ya estaban siguen asignados; el comentario en la OT les cuenta el cambio también en la app.
-- -------------------------------------------------------------------------------------
create or replace function public.asignar_proveedor_ot(p_ot uuid, p_proveedor uuid, p_motivo text, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot      public.ordenes_trabajo;
  v_actual  public.ot_proveedores;
  v_p       public.proveedores;
  v_todos   boolean;
  v_tec     boolean;
  v_nuevo   public.estado_ot;
  v_motivo  text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or not privado.tiene_permiso('proveedores.asignar', v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para asignar proveedores a esta OT.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v_ot.estado not in ('nueva', 'asignada', 'pausada', 'devuelta') then
    raise exception 'En este estado no se puede cambiar el proveedor.' using errcode = '22023';
  end if;
  if length(v_motivo) > 300 then
    raise exception 'El motivo puede tener hasta 300 caracteres.' using errcode = '22023';
  end if;
  v_todos := privado.tiene_permiso('proveedores.asignar', v_ot.empresa_id);
  select * into v_actual from public.ot_proveedores where ot_id = p_ot and quitado_en is null for update;
  if v_actual.id is not null and not v_todos
     and not exists (select 1 from public.proveedores p where p.id = v_actual.proveedor_id and p.para_supervisor) then
    raise exception 'A este proveedor lo eligió el jefe de área: solo el jefe de área lo puede cambiar.' using errcode = '42501';
  end if;

  if p_proveedor is null then
    if v_actual.id is null then
      raise exception 'La OT no tiene proveedor.' using errcode = '22023';
    end if;
  else
    select * into v_p from public.proveedores where id = p_proveedor and empresa_id = v_ot.empresa_id and activo;
    if v_p.id is null then
      raise exception 'Ese proveedor no está disponible.' using errcode = '22023';
    end if;
    if not v_todos and not v_p.para_supervisor then
      raise exception 'El jefe de área no habilitó a ese proveedor para que lo asignes.' using errcode = '42501';
    end if;
    if v_actual.proveedor_id = p_proveedor then
      raise exception 'Ese proveedor ya está asignado a la OT.' using errcode = '22023';
    end if;
  end if;

  v_tec := exists (select 1 from public.ot_tecnicos t where t.ot_id = p_ot);
  if p_proveedor is null and v_ot.estado in ('pausada', 'devuelta') and not v_tec then
    raise exception 'Antes de quitarlo, asigná un técnico: la OT ya empezó.' using errcode = '22023';
  end if;
  update public.ot_proveedores set quitado_en = now(), quitado_por = auth.uid() where id = v_actual.id;
  if p_proveedor is not null then
    insert into public.ot_proveedores (empresa_id, ot_id, proveedor_id, nombre, motivo)
    values (v_ot.empresa_id, p_ot, p_proveedor, v_p.nombre, v_motivo);
  end if;

  v_nuevo := case
    when v_ot.estado = 'nueva' and p_proveedor is not null then 'asignada'
    when v_ot.estado = 'asignada' and p_proveedor is null and not v_tec then 'nueva'
    else v_ot.estado end;
  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo set estado = v_nuevo, version = p_version where id = p_ot;
  perform set_config('app.cambio_estado_ot', '', true);
  if v_nuevo <> v_ot.estado then
    insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo)
      values (v_ot.empresa_id, p_ot, v_ot.estado, v_nuevo);
  end if;
  insert into public.ot_comentarios (empresa_id, ot_id, texto)
  values (v_ot.empresa_id, p_ot,
    case when p_proveedor is null then 'Se quitó al proveedor ' || v_actual.nombre || '.'
         else 'Lo hace un proveedor: ' || v_p.nombre || '.' || coalesce(' ' || v_motivo, '') end);
  perform privado.emitir_evento('ot.proveedor_asignado', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('proveedor', p_proveedor, 'antes', v_actual.proveedor_id));
  return p_version + 1;
end;
$$;

-- -------------------------------------------------------------------------------------
-- El proveedor terminó: la OT pasa a finalizada (queda para validar). Devuelve la nueva versión.
-- -------------------------------------------------------------------------------------
create or replace function public.terminar_proveedor_ot(p_ot uuid, p_comentario text, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot         public.ordenes_trabajo;
  v_nombre     text;
  v_comentario text := btrim(coalesce(p_comentario, ''));
begin
  select * into v_ot from public.ordenes_trabajo where id = p_ot for update;
  if v_ot.id is null or not privado.tiene_permiso('proveedores.asignar', v_ot.empresa_id, v_ot.local_id) then
    raise exception 'No tenés permiso para terminar esta OT.' using errcode = '42501';
  end if;
  if v_ot.version <> p_version then
    raise exception 'La OT fue modificada por otra persona. Volvé a cargarla.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  select p.nombre into v_nombre from public.ot_proveedores p where p.ot_id = p_ot and p.quitado_en is null;
  if v_nombre is null then
    raise exception 'La OT no tiene proveedor.' using errcode = '22023';
  end if;
  if v_ot.estado not in ('asignada', 'pausada', 'devuelta') then
    raise exception 'En este estado no se puede terminar el trabajo del proveedor.' using errcode = '22023';
  end if;
  if length(v_comentario) < 3 then
    raise exception 'Contá qué se hizo (al menos 3 letras).' using errcode = '22023';
  end if;
  if length(v_comentario) > 400 then
    raise exception 'Usá hasta 400 caracteres.' using errcode = '22023';
  end if;
  perform set_config('app.cambio_estado_ot', 'si', true);
  perform set_config('app.termina_proveedor', 'si', true);
  update public.ordenes_trabajo set estado = 'finalizada', finalizada_en = now(), version = p_version where id = p_ot;
  perform set_config('app.termina_proveedor', '', true);
  perform set_config('app.cambio_estado_ot', '', true);
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo, motivo)
    values (v_ot.empresa_id, p_ot, v_ot.estado, 'finalizada', left('Proveedor ' || v_nombre || ': ' || v_comentario, 500));
  perform privado.emitir_evento('ot.estado_cambiado', 'ordenes_trabajo', p_ot, v_ot.empresa_id,
    jsonb_build_object('de', v_ot.estado, 'a', 'finalizada'));
  return p_version + 1;
end;
$$;

-- Los formularios son del técnico: no frenan el cierre de un trabajo que hizo un proveedor.
create or replace function privado.exigir_formularios_enviados()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado = 'finalizada' and old.estado is distinct from 'finalizada'
     and coalesce(current_setting('app.termina_proveedor', true), '') <> 'si'
     and exists (
       select 1 from public.ot_formularios f
        where f.ot_id = new.id
          and not exists (select 1 from public.respuestas_formulario r
                           where r.ot_formulario_id = f.id and r.estado = 'enviada')) then
    raise exception 'Completá y enviá los formularios de la OT antes de finalizarla.' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.guardar_proveedor(uuid, uuid, text, text, text, uuid[], boolean, boolean, integer) from public, anon;
revoke all on function public.asignar_proveedor_ot(uuid, uuid, text, integer) from public, anon;
revoke all on function public.terminar_proveedor_ot(uuid, text, integer) from public, anon;
grant execute on function public.guardar_proveedor(uuid, uuid, text, text, text, uuid[], boolean, boolean, integer) to authenticated;
grant execute on function public.asignar_proveedor_ot(uuid, uuid, text, integer) to authenticated;
grant execute on function public.terminar_proveedor_ot(uuid, text, integer) to authenticated;

-- Permisos en las plantillas de rol y en los roles copiados de ellas.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values ('Administrador', 'proveedores.administrar', 'empresa'),
             ('Administrador', 'proveedores.asignar', 'empresa'),
             ('Coordinador', 'proveedores.administrar', 'empresa'),
             ('Coordinador', 'proveedores.asignar', 'empresa'),
             ('Supervisor regional', 'proveedores.asignar', 'locales_asignados')) as v (rol, permiso, alcance)
join public.roles p on p.es_plantilla and p.nombre = v.rol
join public.roles r on r.id = p.id or r.plantilla_origen_id = p.id
on conflict do nothing;
