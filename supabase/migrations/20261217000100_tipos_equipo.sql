-- ADR 111 – Tipos de equipo: lista gestionable (pedido del dueño: "el campo tipo de equipo debe ser una lista
-- desplegable, con una tabla gestionable y editable de tipos de equipos").
-- · public.tipos_equipo: la lista de cada empresa (nombre único sin importar mayúsculas, baja lógica).
-- · equipos.tipo y formularios.tipos_equipo siguen guardando el nombre (así no cambian las pantallas, la app ni los
--   planes), pero la base exige que sea un tipo activo de la lista y lo escribe igual que en la lista.
-- · Renombrar un tipo lo renombra en sus equipos y formularios.

create table public.tipos_equipo (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 60),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create unique index tipos_equipo_nombre_uq on public.tipos_equipo (empresa_id, lower(nombre));
comment on table public.tipos_equipo is 'Tipos de equipo de cada empresa (ADR 111): lista de equipos, formularios y planes.';

-- Nombre sin espacios de más; la empresa no cambia.
create or replace function privado.preparar_tipo_equipo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := regexp_replace(btrim(new.nombre), '\s+', ' ', 'g');
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Un tipo de equipo no puede cambiar de empresa.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Renombrar: los equipos y formularios que lo usan pasan al nombre nuevo.
create or replace function privado.renombrar_tipo_equipo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.nombre is not distinct from old.nombre then
    return null;
  end if;
  update public.equipos e set tipo = new.nombre
   where e.empresa_id = new.empresa_id and lower(e.tipo) = lower(old.nombre);
  update public.formularios f
     set tipos_equipo = array(select case when lower(x) = lower(old.nombre) then new.nombre else x end
                              from unnest(f.tipos_equipo) x)
   where f.empresa_id = new.empresa_id
     and exists (select 1 from unnest(f.tipos_equipo) x where lower(x) = lower(old.nombre));
  return null;
end;
$$;

create trigger preparar before insert or update on public.tipos_equipo for each row execute function privado.preparar_tipo_equipo();
create trigger antes_de_guardar before insert or update on public.tipos_equipo for each row execute function privado.antes_de_guardar();
create trigger renombrar after update of nombre on public.tipos_equipo for each row execute function privado.renombrar_tipo_equipo();
create trigger auditar after insert or update or delete on public.tipos_equipo for each row execute function privado.auditar();

alter table public.tipos_equipo enable row level security;
-- Los ve cualquier miembro; los crea quien administra la configuración o carga equipos ("+ Nuevo tipo" en el
-- equipo); los cambia (renombrar, dar de baja) solo quien administra la configuración.
create policy tipos_equipo_ver on public.tipos_equipo for select to authenticated
  using (privado.es_miembro(empresa_id));
create policy tipos_equipo_crear on public.tipos_equipo for insert to authenticated
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id)
              or privado.tiene_permiso('equipos.crear', empresa_id)
              or privado.tiene_permiso('equipos.editar', empresa_id));
create policy tipos_equipo_editar on public.tipos_equipo for update to authenticated
  using (privado.tiene_permiso('configuracion.administrar', empresa_id))
  with check (privado.tiene_permiso('configuracion.administrar', empresa_id));

revoke all on public.tipos_equipo from anon;
revoke delete, truncate on public.tipos_equipo from authenticated;
revoke update on public.tipos_equipo from authenticated;
grant select, insert on public.tipos_equipo to authenticated;
grant update (nombre, activo, version) on public.tipos_equipo to authenticated;

-- -------------------------------------------------------------------------------------
-- Equipos y formularios: el tipo tiene que estar en la lista (activo). Lo que ya tenían y no cambia, se respeta.
-- -------------------------------------------------------------------------------------
create or replace function privado.nombre_tipo_equipo(p_empresa uuid, p_tipo text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select t.nombre from public.tipos_equipo t
   where t.empresa_id = p_empresa and lower(t.nombre) = lower(btrim(p_tipo)) and t.activo;
$$;

create or replace function privado.validar_tipo_de_equipo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_nombre text;
begin
  new.tipo := nullif(btrim(new.tipo), '');
  if new.tipo is null or (tg_op = 'UPDATE' and new.tipo is not distinct from old.tipo) then
    return new;
  end if;
  v_nombre := privado.nombre_tipo_equipo(new.empresa_id, new.tipo);
  if v_nombre is null then
    raise exception 'Elegí un tipo de equipo de la lista.' using errcode = '23514', hint = 'tipo_equipo';
  end if;
  new.tipo := v_nombre;
  return new;
end;
$$;
create trigger validar_tipo before insert or update of tipo on public.equipos
  for each row execute function privado.validar_tipo_de_equipo();

create or replace function privado.validar_tipos_formulario()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_lista text[] := '{}';
  x text;
  v_nombre text;
begin
  if tg_op = 'UPDATE' and new.tipos_equipo is not distinct from old.tipos_equipo then
    return new;
  end if;
  foreach x in array coalesce(new.tipos_equipo, '{}') loop
    v_nombre := privado.nombre_tipo_equipo(new.empresa_id, x);
    if v_nombre is null and tg_op = 'UPDATE' and x = any (old.tipos_equipo) then
      v_nombre := x;
    end if;
    if v_nombre is null then
      raise exception 'Elegí tipos de equipo de la lista.' using errcode = '23514', hint = 'tipo_equipo';
    end if;
    if not v_nombre = any (v_lista) then
      v_lista := v_lista || v_nombre;
    end if;
  end loop;
  new.tipos_equipo := v_lista;
  return new;
end;
$$;
create trigger validar_tipos before insert or update of tipos_equipo on public.formularios
  for each row execute function privado.validar_tipos_formulario();

-- -------------------------------------------------------------------------------------
-- Lista inicial: los tipos ya usados (equipos y formularios) y los de siempre en gastronomía.
-- -------------------------------------------------------------------------------------
create or replace function privado.tipos_equipo_iniciales(p_empresa uuid)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.tipos_equipo (empresa_id, nombre)
  select p_empresa, n from unnest(array[
    'Aire acondicionado', 'Anafe', 'Bomba de agua', 'Cafetera', 'Cámara frigorífica', 'Campana', 'Exhibidora',
    'Fabricadora de hielo', 'Freezer', 'Freidora', 'Grupo electrógeno', 'Heladera', 'Horno', 'Lavavajillas',
    'Matafuego', 'Plancha', 'Tablero eléctrico', 'Termotanque']) n
  on conflict (empresa_id, lower(nombre)) do nothing;
$$;

create or replace function privado.empresa_nueva_tipos_equipo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.tipos_equipo_iniciales(new.id);
  return null;
end;
$$;
create trigger tipos_equipo_iniciales after insert on public.empresas
  for each row execute function privado.empresa_nueva_tipos_equipo();

insert into public.tipos_equipo (empresa_id, nombre)
select distinct on (empresa_id, lower(n)) empresa_id, n
from (
  select e.empresa_id, regexp_replace(btrim(e.tipo), '\s+', ' ', 'g') n from public.equipos e where nullif(btrim(e.tipo), '') is not null
  union all
  select f.empresa_id, regexp_replace(btrim(x), '\s+', ' ', 'g') from public.formularios f, unnest(f.tipos_equipo) x
   where nullif(btrim(x), '') is not null
) usados
where length(n) <= 60
order by empresa_id, lower(n), n
on conflict (empresa_id, lower(nombre)) do nothing;

select privado.tipos_equipo_iniciales(id) from public.empresas;

revoke all on function privado.nombre_tipo_equipo(uuid, text) from public;
revoke all on function privado.tipos_equipo_iniciales(uuid) from public;
