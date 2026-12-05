-- =====================================================================================
-- Técnicos: especialidades, locales asignados, turnos y guardias (ADR 016).
-- · Las especialidades son las áreas de gestión (Refrigeración, Plomería, Electricidad...): una sola lista
--   editable que también clasifica equipos, formularios, órdenes y tickets.
-- · tecnico_especialidades / tecnico_locales: qué sabe hacer cada técnico y en qué locales trabaja.
--   No dan permisos (eso sigue en membresia_locales); sirven para sugerir técnicos y armar guardias.
-- · turnos: horarios de trabajo, guardias activas y pasivas, vacaciones, licencias y francos.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Permisos nuevos en las plantillas de rol y en los roles copiados de ellas.
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values
  ('Administrador', 'tecnicos.administrar', 'empresa'),
  ('Administrador', 'turnos.ver', 'empresa'),
  ('Administrador', 'turnos.editar', 'empresa'),
  ('Coordinador', 'tecnicos.administrar', 'empresa'),
  ('Coordinador', 'turnos.ver', 'empresa'),
  ('Coordinador', 'turnos.editar', 'empresa'),
  ('Técnico', 'turnos.ver', 'propio'),
  ('Solo lectura', 'turnos.ver', 'empresa')
) as v (rol, permiso, alcance)
join public.roles p on p.es_plantilla and p.nombre = v.rol
join public.roles r on r.id = p.id or r.plantilla_origen_id = p.id
on conflict do nothing;

-- -------------------------------------------------------------------------------------
-- Especialidades y locales de cada técnico
-- -------------------------------------------------------------------------------------
create table public.tecnico_especialidades (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  area_gestion_id uuid not null references public.areas_gestion (id),
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  unique (empresa_id, usuario_id, area_gestion_id)
);
create index tecnico_especialidades_area_idx on public.tecnico_especialidades (area_gestion_id);

create table public.tecnico_locales (
  id         uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id),
  usuario_id uuid not null references public.usuarios (id),
  local_id   uuid not null references public.locales (id),
  creado_en  timestamptz not null default now(),
  creado_por uuid,
  unique (empresa_id, usuario_id, local_id)
);
create index tecnico_locales_local_idx on public.tecnico_locales (local_id);

-- ¿Puede el usuario actual ver los datos de técnico de esta persona?
create or replace function privado.puede_ver_tecnico(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.tiene_permiso('tecnicos.ver', p_empresa)
      or privado.tiene_permiso('tecnicos.administrar', p_empresa)
      or privado.tiene_permiso('ordenes.asignar', p_empresa)
      or privado.tiene_permiso('turnos.ver', p_empresa)
      or (p_usuario = auth.uid() and privado.es_miembro(p_empresa));
$$;

-- Reemplaza las especialidades y los locales de un técnico. Exige tecnicos.administrar.
create or replace function public.guardar_perfil_tecnico(
  p_empresa uuid, p_usuario uuid, p_especialidades uuid[], p_locales uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_esp uuid[] := coalesce(p_especialidades, '{}');
  v_loc uuid[] := coalesce(p_locales, '{}');
begin
  if not privado.tiene_permiso('tecnicos.administrar', p_empresa) then
    raise exception 'No tenés permiso para editar técnicos.' using errcode = '42501';
  end if;
  if not privado.es_tecnico(p_usuario, p_empresa) then
    raise exception 'Esa persona no es técnico de la empresa.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_esp) x
             where not exists (select 1 from public.areas_gestion a where a.id = x and a.empresa_id = p_empresa)) then
    raise exception 'Alguna especialidad no es de la empresa.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_loc) x
             where not exists (select 1 from public.locales l where l.id = x and l.empresa_id = p_empresa)) then
    raise exception 'Algún local no es de la empresa.' using errcode = '22023';
  end if;

  delete from public.tecnico_especialidades
   where empresa_id = p_empresa and usuario_id = p_usuario and not (area_gestion_id = any (v_esp));
  insert into public.tecnico_especialidades (empresa_id, usuario_id, area_gestion_id, creado_por)
    select p_empresa, p_usuario, x, auth.uid() from (select distinct unnest(v_esp) as x) s
    on conflict do nothing;

  delete from public.tecnico_locales
   where empresa_id = p_empresa and usuario_id = p_usuario and not (local_id = any (v_loc));
  insert into public.tecnico_locales (empresa_id, usuario_id, local_id, creado_por)
    select p_empresa, p_usuario, x, auth.uid() from (select distinct unnest(v_loc) as x) s
    on conflict do nothing;

  perform privado.emitir_evento('tecnico.perfil_actualizado', 'usuarios', p_usuario, p_empresa,
    jsonb_build_object('especialidades', cardinality(v_esp), 'locales', cardinality(v_loc)));
end;
$$;

-- Personas de la empresa para las pantallas de técnicos y turnos (sin permisos de equipo, solo uno mismo).
create or replace function public.personal_empresa(p_empresa uuid)
returns table (id uuid, nombre text, es_tecnico boolean)
language sql stable security definer
set search_path = ''
as $$
  select u.id, trim(u.nombre || ' ' || u.apellido), privado.es_tecnico(u.id, p_empresa)
  from public.usuarios u
  join public.membresias m on m.usuario_id = u.id and m.empresa_id = p_empresa and m.activo
  where u.activo
    and (u.id = auth.uid()
      or privado.tiene_permiso('tecnicos.ver', p_empresa)
      or privado.tiene_permiso('tecnicos.administrar', p_empresa)
      or privado.tiene_permiso('turnos.ver', p_empresa)
      or privado.tiene_permiso('turnos.editar', p_empresa))
  order by 2;
$$;

-- -------------------------------------------------------------------------------------
-- Turnos y guardias
-- -------------------------------------------------------------------------------------
create type public.tipo_turno as enum
  ('trabajo', 'guardia_activa', 'guardia_pasiva', 'vacaciones', 'licencia', 'franco');

create table public.turnos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  tipo            public.tipo_turno not null,
  inicio          timestamptz not null,
  fin             timestamptz not null,
  area_gestion_id uuid references public.areas_gestion (id),
  nota            text check (nota is null or length(nota) <= 300),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  check (fin > inicio),
  check (fin - inicio <= interval '366 days')
);
create index turnos_empresa_idx on public.turnos (empresa_id, inicio);
create index turnos_usuario_idx on public.turnos (usuario_id, inicio);

-- La persona debe ser de la empresa y no puede tener dos turnos que se pisan.
-- Única excepción: una guardia pasiva puede caer en un franco.
create or replace function privado.validar_turno()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Un turno no puede cambiar de empresa.' using errcode = '42501';
  end if;
  if new.fin <= new.inicio then
    raise exception 'El fin tiene que ser después del inicio.' using errcode = '23514', hint = 'turno_fechas';
  end if;
  if not exists (select 1 from public.membresias m
                 where m.usuario_id = new.usuario_id and m.empresa_id = new.empresa_id and m.activo) then
    raise exception 'La persona no es de la empresa.' using errcode = '23514', hint = 'persona_otra_empresa';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'El área no pertenece a la empresa del turno.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;

  -- Evita que dos cargas al mismo tiempo dejen turnos superpuestos.
  perform pg_advisory_xact_lock(hashtextextended('turnos:' || new.usuario_id::text, 0));
  if exists (
    select 1 from public.turnos t
    where t.usuario_id = new.usuario_id and t.empresa_id = new.empresa_id and t.id <> new.id
      and tstzrange(t.inicio, t.fin) && tstzrange(new.inicio, new.fin)
      and not ((t.tipo = 'franco' and new.tipo = 'guardia_pasiva')
            or (t.tipo = 'guardia_pasiva' and new.tipo = 'franco'))) then
    raise exception 'Ese horario se pisa con otro turno de la misma persona.'
      using errcode = '23514', hint = 'turno_superpuesto';
  end if;
  return new;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger auditar after insert or delete on public.tecnico_especialidades for each row execute function privado.auditar();
create trigger auditar after insert or delete on public.tecnico_locales        for each row execute function privado.auditar();
create trigger antes_de_guardar before insert or update on public.turnos for each row execute function privado.antes_de_guardar();
create trigger validar          before insert or update on public.turnos for each row execute function privado.validar_turno();
create trigger auditar after insert or update or delete on public.turnos for each row execute function privado.auditar();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.tecnico_especialidades enable row level security;
alter table public.tecnico_locales        enable row level security;
alter table public.turnos                 enable row level security;

create policy tecnico_especialidades_ver on public.tecnico_especialidades for select to authenticated
  using (privado.puede_ver_tecnico(empresa_id, usuario_id));
create policy tecnico_locales_ver on public.tecnico_locales for select to authenticated
  using (privado.puede_ver_tecnico(empresa_id, usuario_id));

create policy turnos_ver on public.turnos for select to authenticated
  using (privado.tiene_permiso('turnos.ver', empresa_id, null, usuario_id));
create policy turnos_crear on public.turnos for insert to authenticated
  with check (privado.tiene_permiso('turnos.editar', empresa_id));
create policy turnos_editar on public.turnos for update to authenticated
  using (privado.tiene_permiso('turnos.editar', empresa_id))
  with check (privado.tiene_permiso('turnos.editar', empresa_id));
create policy turnos_borrar on public.turnos for delete to authenticated
  using (privado.tiene_permiso('turnos.editar', empresa_id));

-- Privilegios: especialidades y locales solo por guardar_perfil_tecnico().
revoke all on public.tecnico_especialidades, public.tecnico_locales, public.turnos from anon;
revoke insert, update, delete, truncate on public.tecnico_especialidades, public.tecnico_locales from authenticated;
revoke insert, update, truncate on public.turnos from authenticated;
grant insert (empresa_id, usuario_id, tipo, inicio, fin, area_gestion_id, nota) on public.turnos to authenticated;
grant update (usuario_id, tipo, inicio, fin, area_gestion_id, nota, version) on public.turnos to authenticated;

revoke all on function public.guardar_perfil_tecnico(uuid, uuid, uuid[], uuid[]) from public, anon;
revoke all on function public.personal_empresa(uuid) from public, anon;
revoke all on function privado.puede_ver_tecnico(uuid, uuid) from public, anon;
grant execute on function privado.puede_ver_tecnico(uuid, uuid) to authenticated;
grant execute on function public.guardar_perfil_tecnico(uuid, uuid, uuid[], uuid[]) to authenticated;
grant execute on function public.personal_empresa(uuid) to authenticated;
