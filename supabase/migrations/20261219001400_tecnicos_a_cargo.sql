-- =====================================================================================
-- ADR 132 – Técnicos a cargo de un supervisor (pedido del dueño, 19/12).
--
-- Además de sus locales, a una persona con alcance "locales asignados" (Supervisor regional) se le eligen
-- técnicos a cargo. Con eso ve lo de esos técnicos aunque trabajen en locales que no son suyos:
--   · OT donde está asignado alguno de sus técnicos (y todo lo de la OT: equipos, formularios, historial...).
--   · Pedidos (tickets) que hizo alguno de sus técnicos o que están en una OT de sus técnicos.
--   · Sus técnicos en la Agenda (filas) y en las listas de técnicos.
--   · Reportes y tablero: salen de lo que puede ver, así que se suman solos.
-- Solo para VER: ejecutar, asignar o validar siguen pidiendo estar asignado o el local.
-- Alcance "propio" (técnico) no cambia: los técnicos a cargo no le suman nada.
-- Se guardan desde Personal (ficha de la persona) con guardar_membresia, igual que los locales a cargo.
-- Al ponerle un técnico a cargo, el técnico arranca con los mismos locales de trabajo que el supervisor
-- (se suman a los que ya tenía; después se editan en su ficha de Técnicos).
-- El supervisor también ve el nombre y los equipos de un local donde su técnico tiene una OT.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Tabla
-- -------------------------------------------------------------------------------------
create table public.membresia_tecnicos (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  membresia_id uuid not null references public.membresias (id) on delete cascade,
  tecnico_id   uuid not null references public.usuarios (id),
  creado_en    timestamptz not null default now(),
  creado_por   uuid default auth.uid(),
  unique (membresia_id, tecnico_id)
);
create index membresia_tecnicos_tecnico_idx on public.membresia_tecnicos (empresa_id, tecnico_id);

create trigger auditar after insert or delete on public.membresia_tecnicos
  for each row execute function privado.auditar();

-- La membresía y el técnico tienen que ser de la misma empresa; nadie se tiene a cargo a sí mismo.
create or replace function privado.validar_membresia_tecnico()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.membresias m where m.id = new.membresia_id and m.empresa_id = new.empresa_id) then
    raise exception 'La persona no es de la empresa.' using errcode = '22023';
  end if;
  if exists (select 1 from public.membresias m where m.id = new.membresia_id and m.usuario_id = new.tecnico_id) then
    raise exception 'Nadie puede tenerse a cargo a sí mismo.' using errcode = '22023';
  end if;
  if not privado.es_tecnico(new.tecnico_id, new.empresa_id) then
    raise exception 'Uno de los técnicos no es técnico activo de la empresa.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger validar before insert on public.membresia_tecnicos
  for each row execute function privado.validar_membresia_tecnico();

alter table public.membresia_tecnicos enable row level security;

-- Ve las filas quien ve el personal, y cada uno las suyas.
create policy membresia_tecnicos_ver on public.membresia_tecnicos for select to authenticated
  using (privado.tiene_permiso('usuarios.ver', empresa_id)
         or exists (select 1 from public.membresias m where m.id = membresia_id and m.usuario_id = (select auth.uid())));
-- Igual que los locales de una membresía (ADR 116): usuarios.editar y persona de rol menor.
create policy membresia_tecnicos_crear on public.membresia_tecnicos for insert to authenticated
  with check (privado.tiene_permiso('usuarios.editar', empresa_id)
              and empresa_id = privado.empresa_de_membresia(membresia_id)
              and privado.membresia_gestionable(membresia_id));
create policy membresia_tecnicos_quitar on public.membresia_tecnicos for delete to authenticated
  using (privado.tiene_permiso('usuarios.editar', empresa_id) and privado.membresia_gestionable(membresia_id));

revoke all on public.membresia_tecnicos from anon;
revoke update, truncate on public.membresia_tecnicos from authenticated;
grant select, insert, delete on public.membresia_tecnicos to authenticated;
grant execute on function privado.membresia_gestionable(uuid) to authenticated;
grant execute on function privado.empresa_de_membresia(uuid) to authenticated;

-- -------------------------------------------------------------------------------------
-- ¿Es técnico a cargo de quien está conectado?
-- -------------------------------------------------------------------------------------
create or replace function privado.tecnico_a_cargo(p_empresa uuid, p_tecnico uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_tecnico is not null and exists (
    select 1
    from public.membresia_tecnicos mt
    join public.membresias m on m.id = mt.membresia_id and m.activo
    where mt.empresa_id = p_empresa and mt.tecnico_id = p_tecnico and m.usuario_id = auth.uid());
$$;

-- Un técnico a cargo de quien está conectado que esté asignado a la OT (o null).
create or replace function privado.tecnico_a_cargo_en_ot(p_ot uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select t.usuario_id
  from public.ot_tecnicos t
  join public.ordenes_trabajo o on o.id = t.ot_id
  where t.ot_id = p_ot and privado.tecnico_a_cargo(o.empresa_id, t.usuario_id)
  limit 1;
$$;

-- Para VER una OT: quien está conectado si está asignado; si no, un técnico suyo asignado.
create or replace function privado.propietario_ot(p_ot uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select coalesce(privado.asignado_a_ot(p_ot), privado.tecnico_a_cargo_en_ot(p_ot));
$$;

-- Un técnico a cargo de quien está conectado con una OT en ese local (o null).
create or replace function privado.tecnico_a_cargo_en_local(p_local uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select mt.tecnico_id
  from public.membresias m
  join public.membresia_tecnicos mt on mt.membresia_id = m.id
  join public.ot_tecnicos t on t.usuario_id = mt.tecnico_id and t.empresa_id = mt.empresa_id
  join public.ordenes_trabajo o on o.id = t.ot_id and o.local_id = p_local
  where m.usuario_id = auth.uid() and m.activo
  limit 1;
$$;

-- El técnico arranca con los locales de su supervisor (se suman a los suyos). Lo llama guardar_membresia.
create or replace function privado.copiar_locales_a_tecnico(p_empresa uuid, p_tecnico uuid, p_locales uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('usuarios.editar', p_empresa) then
    raise exception 'No tenés permiso para cambiar los técnicos a cargo.' using errcode = '42501';
  end if;
  insert into public.tecnico_locales (empresa_id, usuario_id, local_id, creado_por)
  select p_empresa, p_tecnico, l, auth.uid()
  from (select distinct l from unnest(coalesce(p_locales, '{}')) l) x
  where exists (select 1 from public.locales lo where lo.id = x.l and lo.empresa_id = p_empresa)
  on conflict (empresa_id, usuario_id, local_id) do nothing;
end;
$$;

-- -------------------------------------------------------------------------------------
-- tiene_permiso: con alcance "locales asignados", el propietario también puede ser un técnico a cargo.
-- (Con alcance "propio" sigue siendo solo uno mismo.)
-- -------------------------------------------------------------------------------------
create or replace function privado.tiene_permiso(
  p_permiso     text,
  p_empresa     uuid,
  p_local       uuid default null,
  p_propietario uuid default null
)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_alcance public.alcance_permiso;
begin
  if auth.uid() is null or p_empresa is null then
    return false;
  end if;
  v_alcance := privado.alcance_actual(p_permiso, p_empresa);
  if v_alcance is null then
    return false;
  elsif v_alcance = 'empresa' then
    return true;
  elsif v_alcance = 'locales_asignados' then
    return (p_local is not null and exists (
              select 1
              from public.membresias m
              join public.membresia_locales ml on ml.membresia_id = m.id
              where m.usuario_id = auth.uid() and m.empresa_id = p_empresa
                and m.activo and ml.local_id = p_local))
        or (p_propietario is not null and p_propietario = auth.uid())
        or (p_propietario is not null and privado.tecnico_a_cargo(p_empresa, p_propietario));
  else -- propio
    return p_propietario is not null and p_propietario = auth.uid();
  end if;
end;
$$;

-- OT y todo lo que cuelga de ella: para ver, también las de sus técnicos. Para el resto, como siempre.
create or replace function privado.puede_en_ot(p_permiso text, p_ot uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select privado.tiene_permiso(p_permiso, o.empresa_id, o.local_id,
             case when p_permiso like '%.ver' then privado.propietario_ot(o.id) else privado.asignado_a_ot(o.id) end)
    from public.ordenes_trabajo o where o.id = p_ot), false);
$$;

drop policy ordenes_ver on public.ordenes_trabajo;
create policy ordenes_ver on public.ordenes_trabajo for select to authenticated
  using (privado.tiene_permiso('ordenes.ver', empresa_id, local_id, privado.propietario_ot(id)));

-- Pedidos: los del local, los propios, los que hizo un técnico a cargo y los de una OT de sus técnicos.
drop policy tickets_ver on public.tickets;
create policy tickets_ver on public.tickets for select to authenticated
  using (privado.tiene_permiso('tickets.ver', empresa_id, local_id, creado_por)
         or (ot_id is not null and privado.tiene_permiso('tickets.ver', empresa_id, null, privado.tecnico_a_cargo_en_ot(ot_id))));

-- Nombre y equipos del local donde un técnico suyo tiene una OT (si no, la OT se vería sin local).
drop policy locales_ver on public.locales;
create policy locales_ver on public.locales for select to authenticated
  using (privado.tiene_permiso('locales.ver', empresa_id, id)
         or privado.tiene_permiso('locales.ver', empresa_id, null, privado.tecnico_a_cargo_en_local(id)));
drop policy equipos_ver on public.equipos;
create policy equipos_ver on public.equipos for select to authenticated
  using (privado.tiene_permiso('equipos.ver', empresa_id, local_id)
         or privado.tiene_permiso('equipos.ver', empresa_id, null, privado.tecnico_a_cargo_en_local(local_id)));

-- Ver a sus técnicos (especialidades y locales de trabajo).
create or replace function privado.puede_ver_tecnico(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.tiene_permiso('tecnicos.ver', p_empresa)
      or privado.tiene_permiso('tecnicos.administrar', p_empresa)
      or privado.tiene_permiso('ordenes.asignar', p_empresa)
      or privado.tiene_permiso('turnos.ver', p_empresa)
      or (p_usuario = auth.uid() and privado.es_miembro(p_empresa))
      or privado.tecnico_a_cargo(p_empresa, p_usuario);
$$;

-- Lista de técnicos (filas de la Agenda, filtros): toda la empresa con ordenes.ver de empresa; si no, los suyos.
create or replace function public.tecnicos_empresa(p_empresa uuid)
returns table (id uuid, nombre text)
language sql stable security definer
set search_path = ''
as $$
  select u.id, trim(u.nombre || ' ' || u.apellido)
  from public.usuarios u
  where privado.es_tecnico(u.id, p_empresa)
    and (privado.tiene_permiso('ordenes.ver', p_empresa) or privado.tecnico_a_cargo(p_empresa, u.id))
  order by 2;
$$;

-- Los técnicos a cargo de quien está conectado (para la Agenda del supervisor).
create or replace function public.mis_tecnicos_a_cargo(p_empresa uuid)
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select mt.tecnico_id
  from public.membresia_tecnicos mt
  join public.membresias m on m.id = mt.membresia_id and m.activo
  where mt.empresa_id = p_empresa and m.usuario_id = auth.uid();
$$;

-- -------------------------------------------------------------------------------------
-- Personal: la lista trae los técnicos a cargo de cada persona.
-- -------------------------------------------------------------------------------------
drop function public.usuarios_empresa(uuid);
create function public.usuarios_empresa(p_empresa uuid)
returns table (membresia_id uuid, usuario_id uuid, nombre text, apellido text, email text, rol_id uuid, rol_nombre text,
               locales uuid[], activo boolean, ultimo_ingreso timestamptz, version integer,
               nombre_usuario text, telefono text, gestionable boolean, tecnicos uuid[])
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('usuarios.ver', p_empresa) then
    raise exception 'No tenés permiso para ver los usuarios.' using errcode = '42501';
  end if;
  return query
  select m.id, u.id, u.nombre, u.apellido, au.email::text, r.id, r.nombre,
         coalesce((select array_agg(ml.local_id order by ml.local_id) from public.membresia_locales ml where ml.membresia_id = m.id), '{}'),
         m.activo and u.activo, au.last_sign_in_at, m.version, u.nombre_usuario, u.telefono,
         u.id <> auth.uid() and (privado.es_superadmin() or not u.es_superadmin) and privado.rol_menor(r.id, p_empresa),
         coalesce((select array_agg(mt.tecnico_id order by mt.tecnico_id) from public.membresia_tecnicos mt where mt.membresia_id = m.id), '{}')
  from public.membresias m
  join public.usuarios u on u.id = m.usuario_id
  join auth.users au     on au.id = u.id
  join public.roles r    on r.id = m.rol_id
  where m.empresa_id = p_empresa
  order by lower(u.nombre), lower(u.apellido), au.email;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Guardar: guardar_membresia suma los técnicos a cargo (null = no se tocan).
-- -------------------------------------------------------------------------------------
drop function public.guardar_membresia(uuid, uuid, uuid[], boolean, integer);
create function public.guardar_membresia(p_membresia uuid, p_rol uuid, p_locales uuid[], p_activo boolean, p_version integer,
                                         p_tecnicos uuid[] default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v public.membresias;
  v_tecnico uuid;
begin
  select * into v from public.membresias where id = p_membresia;
  if v.id is null or not privado.tiene_permiso('usuarios.ver', v.empresa_id) then
    raise exception 'No encontramos a esa persona.' using errcode = '42501';
  end if;
  if v.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if v.usuario_id = auth.uid() and (p_rol is distinct from v.rol_id or not p_activo) then
    raise exception 'No podés cambiar tu propio rol ni desactivarte.' using errcode = '42501';
  end if;
  if p_rol is distinct from v.rol_id then
    perform privado.validar_rol_y_locales(v.empresa_id, p_rol, p_locales);
  elsif exists (select 1 from unnest(coalesce(p_locales, '{}')) l
                where not exists (select 1 from public.locales x where x.id = l and x.empresa_id = v.empresa_id)) then
    raise exception 'Uno de los locales no es de la empresa.' using errcode = '22023';
  end if;
  if p_rol is distinct from v.rol_id or p_activo is distinct from v.activo then
    update public.membresias set rol_id = p_rol, activo = p_activo, version = p_version where id = p_membresia;
    if not found then
      raise exception 'No tenés permiso para cambiar a esta persona.' using errcode = '42501';
    end if;
  end if;
  if not (select coalesce(array_agg(local_id order by local_id), '{}') from public.membresia_locales where membresia_id = p_membresia)
         = (select coalesce(array_agg(distinct l order by l), '{}') from unnest(coalesce(p_locales, '{}')) l) then
    if not privado.tiene_permiso('usuarios.editar', v.empresa_id) then
      raise exception 'No tenés permiso para cambiar los locales.' using errcode = '42501';
    end if;
    delete from public.membresia_locales where membresia_id = p_membresia and local_id <> all (coalesce(p_locales, '{}'));
    insert into public.membresia_locales (membresia_id, local_id)
      select p_membresia, l from (select distinct l from unnest(coalesce(p_locales, '{}')) l) x
      where not exists (select 1 from public.membresia_locales ml where ml.membresia_id = p_membresia and ml.local_id = x.l);
  end if;
  if p_tecnicos is not null
     and not (select coalesce(array_agg(tecnico_id order by tecnico_id), '{}') from public.membresia_tecnicos where membresia_id = p_membresia)
             = (select coalesce(array_agg(distinct t order by t), '{}') from unnest(p_tecnicos) t) then
    if not privado.tiene_permiso('usuarios.editar', v.empresa_id) then
      raise exception 'No tenés permiso para cambiar los técnicos a cargo.' using errcode = '42501';
    end if;
    if not privado.membresia_gestionable(p_membresia) then
      raise exception 'No podés cambiar a alguien de tu mismo nivel o de uno mayor.' using errcode = '42501';
    end if;
    delete from public.membresia_tecnicos where membresia_id = p_membresia and tecnico_id <> all (p_tecnicos);
    for v_tecnico in
      select x.t from (select distinct t from unnest(p_tecnicos) t) x
      where not exists (select 1 from public.membresia_tecnicos mt where mt.membresia_id = p_membresia and mt.tecnico_id = x.t)
    loop
      insert into public.membresia_tecnicos (empresa_id, membresia_id, tecnico_id) values (v.empresa_id, p_membresia, v_tecnico);
      -- De arranque, los mismos locales que su supervisor.
      perform privado.copiar_locales_a_tecnico(v.empresa_id, v_tecnico, p_locales);
    end loop;
  end if;
  return (select version from public.membresias where id = p_membresia);
end;
$$;

-- -------------------------------------------------------------------------------------
-- El Supervisor regional (plantilla y copias) ve la Agenda de sus locales y técnicos.
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, 'agenda.ver', 'locales_asignados'
from public.roles r
where r.nombre = 'Supervisor regional' and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict (rol_id, permiso_codigo) do nothing;

-- -------------------------------------------------------------------------------------
-- Privilegios
-- -------------------------------------------------------------------------------------
revoke all on function privado.tecnico_a_cargo(uuid, uuid) from public, anon;
revoke all on function privado.tecnico_a_cargo_en_ot(uuid) from public, anon;
revoke all on function privado.propietario_ot(uuid) from public, anon;
revoke all on function privado.validar_membresia_tecnico() from public;
revoke all on function privado.tecnico_a_cargo_en_local(uuid) from public, anon;
grant execute on function privado.tecnico_a_cargo_en_local(uuid) to authenticated;
revoke all on function privado.copiar_locales_a_tecnico(uuid, uuid, uuid[]) from public, anon;
grant execute on function privado.copiar_locales_a_tecnico(uuid, uuid, uuid[]) to authenticated;
grant execute on function privado.tecnico_a_cargo(uuid, uuid) to authenticated;
grant execute on function privado.tecnico_a_cargo_en_ot(uuid) to authenticated;
grant execute on function privado.propietario_ot(uuid) to authenticated;
revoke all on function public.usuarios_empresa(uuid) from public, anon;
grant execute on function public.usuarios_empresa(uuid) to authenticated;
revoke all on function public.guardar_membresia(uuid, uuid, uuid[], boolean, integer, uuid[]) from public, anon;
grant execute on function public.guardar_membresia(uuid, uuid, uuid[], boolean, integer, uuid[]) to authenticated;
revoke all on function public.tecnicos_empresa(uuid) from public, anon;
grant execute on function public.tecnicos_empresa(uuid) to authenticated;
revoke all on function public.mis_tecnicos_a_cargo(uuid) from public, anon;
grant execute on function public.mis_tecnicos_a_cargo(uuid) to authenticated;
