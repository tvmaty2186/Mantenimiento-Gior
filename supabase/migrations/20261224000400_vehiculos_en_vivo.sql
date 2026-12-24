-- =====================================================================================
-- ADR 155 – Cuadrillas en vivo y vehículos (pedido del dueño, 24/12).
--
--   · public.vehiculos: la lista de la empresa (permiso vehiculos.administrar).
--   · public.vehiculo_usos: quién lo lleva cada día, una cuadrilla o un técnico que anda solo. Rotan: se eligen por día
--     y se pueden cambiar en el día; queda el historial (desde / hasta). "Vigente" = hasta es null.
--   · public.cuadrillas_en_vivo(): última posición de hoy, visita abierta y OT de cada técnico (cuadrillas.ver_en_vivo:
--     Administrador y Coordinador, todos; Supervisor regional, sus técnicos a cargo).
-- Los usos se escriben solo con asignar_vehiculo().
-- =====================================================================================

create table public.vehiculos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(btrim(nombre)) between 1 and 40),
  patente         text check (patente is null or patente ~ '^[A-Z0-9]{5,10}$'),
  modelo          text check (modelo is null or length(btrim(modelo)) between 1 and 60),
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
create unique index vehiculos_nombre_uq on public.vehiculos (empresa_id, lower(nombre));
create unique index vehiculos_patente_uq on public.vehiculos (empresa_id, patente) where patente is not null;

create table public.vehiculo_usos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  vehiculo_id     uuid not null references public.vehiculos (id),
  fecha           date not null,
  cuadrilla_id    uuid references public.cuadrillas (id),
  usuario_id      uuid references public.usuarios (id),
  conductor_id    uuid references public.usuarios (id),
  desde           timestamptz not null default clock_timestamp(),
  hasta           timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  constraint vehiculo_usos_de_quien check (num_nonnulls(cuadrilla_id, usuario_id) = 1)
);
-- Uno por vez: el vehículo, la cuadrilla y el que anda solo.
create unique index vehiculo_usos_vehiculo_uq on public.vehiculo_usos (vehiculo_id, fecha) where hasta is null;
create unique index vehiculo_usos_cuadrilla_uq on public.vehiculo_usos (cuadrilla_id) where hasta is null and cuadrilla_id is not null;
create unique index vehiculo_usos_usuario_uq on public.vehiculo_usos (empresa_id, usuario_id, fecha) where hasta is null and usuario_id is not null;
create index vehiculo_usos_dia_idx on public.vehiculo_usos (empresa_id, fecha);

create trigger antes_de_guardar before insert or update on public.vehiculos for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.vehiculo_usos for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.vehiculos for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.vehiculo_usos for each row execute function privado.auditar();

alter table public.vehiculos enable row level security;
alter table public.vehiculo_usos enable row level security;
-- Los ve quien arma cuadrillas, aunque sea solo la suya (el técnico elige con cuál sale).
create policy vehiculos_ver on public.vehiculos for select to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id)
      or privado.tiene_permiso('cuadrillas.gestionar', empresa_id, null, (select auth.uid())));
create policy vehiculos_crear on public.vehiculos for insert to authenticated
  with check (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculos_editar on public.vehiculos for update to authenticated
  using (privado.tiene_permiso('vehiculos.administrar', empresa_id))
  with check (privado.tiene_permiso('vehiculos.administrar', empresa_id));
create policy vehiculo_usos_ver on public.vehiculo_usos for select to authenticated
  using (privado.tiene_permiso('cuadrillas.gestionar', empresa_id, null, (select auth.uid())));

revoke all on public.vehiculos, public.vehiculo_usos from anon, authenticated;
grant select, insert, update on public.vehiculos to authenticated;
grant select on public.vehiculo_usos to authenticated;

-- -------------------------------------------------------------------------------------
-- Ayudas internas
-- -------------------------------------------------------------------------------------
create or replace function privado.quien_lleva(p_uso public.vehiculo_usos)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case when p_uso.cuadrilla_id is not null
    then (select 'Cuadrilla ' || c.numero from public.cuadrillas c where c.id = p_uso.cuadrilla_id)
    else privado.nombre_persona(p_uso.usuario_id) end;
$$;

-- El vehículo de una cuadrilla (el último, si ya terminó) o del que anda solo ese día.
create or replace function privado.vehiculo_de(p_cuadrilla uuid, p_usuario uuid, p_fecha date)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('id', v.id, 'nombre', v.nombre, 'patente', v.patente, 'modelo', v.modelo,
           'conductor_id', u.conductor_id,
           'conductor', case when u.conductor_id is not null then privado.nombre_persona(u.conductor_id) end)
  from public.vehiculo_usos u
  join public.vehiculos v on v.id = u.vehiculo_id
  left join public.cuadrillas c on c.id = u.cuadrilla_id
  where ((p_cuadrilla is not null and u.cuadrilla_id = p_cuadrilla)
      or (p_cuadrilla is null and u.usuario_id = p_usuario and u.fecha = p_fecha))
    and (u.hasta is null or u.hasta = c.terminada_en)
  order by u.desde desc limit 1;
$$;

create or replace function privado.vehiculos_del_dia(p_empresa uuid, p_fecha date)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'nombre', v.nombre, 'patente', v.patente, 'modelo', v.modelo,
           'lo_tiene', case when u.id is not null then privado.quien_lleva(u) end) order by lower(v.nombre)), '[]'::jsonb)
  from public.vehiculos v
  left join public.vehiculo_usos u on u.vehiculo_id = v.id and u.fecha = p_fecha and u.hasta is null
  where v.empresa_id = p_empresa and v.activo;
$$;

-- Cuando la cuadrilla termina, el vehículo queda libre.
create or replace function privado.soltar_vehiculo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.vehiculo_usos set hasta = new.terminada_en where cuadrilla_id = new.id and hasta is null;
  return null;
end;
$$;
create trigger soltar_vehiculo after update on public.cuadrillas
  for each row when (old.terminada_en is null and new.terminada_en is not null) execute function privado.soltar_vehiculo();

-- Quien entra a una cuadrilla con un vehículo lo aporta (si la cuadrilla no tiene); el que sale deja de manejar.
create or replace function privado.vehiculo_del_integrante()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v public.vehiculo_usos;
begin
  if new.hasta is not null then
    update public.vehiculo_usos set conductor_id = null
     where cuadrilla_id = new.cuadrilla_id and hasta is null and conductor_id = new.usuario_id;
    return null;
  end if;
  if new.estado = 'confirmado' then
    update public.vehiculo_usos set hasta = clock_timestamp()
     where empresa_id = new.empresa_id and usuario_id = new.usuario_id and fecha = new.fecha and hasta is null
    returning * into v;
    if v.id is not null and not exists (select 1 from public.vehiculo_usos u where u.cuadrilla_id = new.cuadrilla_id and u.hasta is null) then
      insert into public.vehiculo_usos (empresa_id, vehiculo_id, fecha, cuadrilla_id, conductor_id)
      values (v.empresa_id, v.vehiculo_id, v.fecha, new.cuadrilla_id, new.usuario_id);
    end if;
  end if;
  return null;
end;
$$;
create trigger vehiculo_del_integrante after insert or update on public.cuadrilla_integrantes
  for each row execute function privado.vehiculo_del_integrante();

-- -------------------------------------------------------------------------------------
-- Dar, cambiar o quitar (p_vehiculo null) el vehículo de una cuadrilla o de un técnico que anda solo
-- -------------------------------------------------------------------------------------
create or replace function public.asignar_vehiculo(
  p_empresa uuid, p_vehiculo uuid, p_cuadrilla uuid default null, p_usuario uuid default null,
  p_fecha date default null, p_conductor uuid default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo        uuid := auth.uid();
  v_alcance   public.alcance_permiso := privado.alcance_actual('cuadrillas.gestionar', p_empresa);
  v_panel     boolean;
  v_c         public.cuadrillas;
  v_fecha     date;
  v_v         public.vehiculos;
  v_uso       public.vehiculo_usos;
  v_gente     uuid[];
  v_antes     uuid[];
  v_conductor uuid := p_conductor;
  v_quitado   boolean;
begin
  if v_alcance is null then
    raise exception 'No tenés permiso para elegir vehículos.' using errcode = '42501';
  end if;
  v_panel := v_alcance <> 'propio';
  if num_nonnulls(p_cuadrilla, p_usuario) <> 1 then
    raise exception 'Elegí para quién es el vehículo.' using errcode = '22023';
  end if;

  if p_cuadrilla is not null then
    select * into v_c from public.cuadrillas where id = p_cuadrilla and empresa_id = p_empresa;
    if v_c.id is null or not privado.ve_cuadrilla(v_c.id) then
      raise exception 'No encontramos esa cuadrilla.' using errcode = '42501';
    end if;
    v_fecha := v_c.fecha;
  else
    v_fecha := coalesce(p_fecha, privado.hoy_ar());
    if not (case when v_panel then privado.gestiona_en_cuadrilla(p_empresa, p_usuario) else p_usuario = v_yo end)
       or not privado.va_en_cuadrilla(p_empresa, p_usuario) then
      raise exception 'No podés elegir el vehículo de esa persona.' using errcode = '42501';
    end if;
  end if;
  if v_fecha < privado.hoy_ar() or v_fecha > privado.hoy_ar() + 31 or (not v_panel and v_fecha <> privado.hoy_ar()) then
    raise exception 'Ese día no se puede cambiar.' using errcode = '22023';
  end if;
  perform privado.trabar_cuadrillas(p_empresa, v_fecha);

  if p_cuadrilla is not null then
    select * into v_c from public.cuadrillas where id = p_cuadrilla;
    if v_c.terminada_en is not null then
      raise exception 'Esa cuadrilla ya terminó.' using errcode = '22023';
    end if;
    select array_agg(i.usuario_id) into v_gente from public.cuadrilla_integrantes i where i.cuadrilla_id = v_c.id and i.hasta is null;
    if v_panel then
      if not exists (select 1 from unnest(v_gente) t where privado.gestiona_en_cuadrilla(p_empresa, t)) then
        raise exception 'En esa cuadrilla no tenés técnicos a cargo.' using errcode = '42501';
      end if;
    elsif not exists (select 1 from public.cuadrilla_integrantes i
                      where i.cuadrilla_id = v_c.id and i.usuario_id = v_yo and i.estado = 'confirmado' and i.hasta is null) then
      raise exception 'Solo elige el vehículo quien está en la cuadrilla.' using errcode = '42501';
    end if;
    if v_conductor is not null and not (v_conductor = any (v_gente)) then
      raise exception 'Quien maneja tiene que estar en la cuadrilla.' using errcode = '22023';
    end if;
    if not v_panel then
      v_conductor := coalesce(v_conductor, v_yo);
    end if;
  else
    if exists (select 1 from public.cuadrilla_integrantes i where i.empresa_id = p_empresa and i.usuario_id = p_usuario
                 and i.fecha = v_fecha and i.estado = 'confirmado' and i.hasta is null) then
      raise exception 'Está en una cuadrilla: el vehículo se elige para la cuadrilla.' using errcode = '22023';
    end if;
    v_gente := array[p_usuario];
    v_conductor := p_usuario;
  end if;

  if p_vehiculo is not null then
    select * into v_v from public.vehiculos where id = p_vehiculo and empresa_id = p_empresa and activo;
    if v_v.id is null then
      raise exception 'Ese vehículo no está en la lista.' using errcode = '22023';
    end if;
    select * into v_uso from public.vehiculo_usos where vehiculo_id = p_vehiculo and fecha = v_fecha and hasta is null;
    if v_uso.id is not null then
      if v_uso.cuadrilla_id is not distinct from p_cuadrilla and v_uso.usuario_id is not distinct from p_usuario then
        update public.vehiculo_usos set conductor_id = v_conductor where id = v_uso.id;
        return;
      end if;
      if not v_panel then
        raise exception 'Ese vehículo lo tiene %. Pedile al coordinador que lo cambie.', privado.quien_lleva(v_uso) using errcode = '22023';
      end if;
      select coalesce(array_agg(i.usuario_id), array[v_uso.usuario_id]) into v_antes
        from public.cuadrilla_integrantes i where i.cuadrilla_id = v_uso.cuadrilla_id and i.hasta is null;
      if not exists (select 1 from unnest(v_antes) t where privado.gestiona_en_cuadrilla(p_empresa, t)) then
        raise exception 'Ese vehículo lo tiene %, que no está a tu cargo.', privado.quien_lleva(v_uso) using errcode = '42501';
      end if;
      update public.vehiculo_usos set hasta = clock_timestamp() where id = v_uso.id;
      perform privado.avisar_vehiculo(p_empresa, v_v.id, v_antes, privado.dia_de_cuadrilla(v_fecha) || ' ya no llevás ' || v_v.nombre,
        'Lo cambió ' || privado.nombre_persona(v_yo) || '.');
    end if;
  end if;

  update public.vehiculo_usos set hasta = clock_timestamp()
   where hasta is null and (cuadrilla_id = p_cuadrilla or (p_usuario is not null and empresa_id = p_empresa and usuario_id = p_usuario and fecha = v_fecha));
  v_quitado := found;
  if p_vehiculo is null then
    if v_quitado then
      perform privado.avisar_vehiculo(p_empresa, null, v_gente, privado.dia_de_cuadrilla(v_fecha) || ' quedaste sin vehículo',
        'Lo cambió ' || privado.nombre_persona(v_yo) || '.');
    end if;
    return;
  end if;
  insert into public.vehiculo_usos (empresa_id, vehiculo_id, fecha, cuadrilla_id, usuario_id, conductor_id)
  values (p_empresa, p_vehiculo, v_fecha, p_cuadrilla, p_usuario, v_conductor);
  perform privado.avisar_vehiculo(p_empresa, v_v.id, v_gente, privado.dia_de_cuadrilla(v_fecha) || ' llevás ' || v_v.nombre,
    'Lo eligió ' || privado.nombre_persona(v_yo) || '.'
      || case when v_conductor is not null and p_cuadrilla is not null then ' Maneja ' || privado.nombre_persona(v_conductor) || '.' else '' end);
end;
$$;

-- El vehículo del día avisa como un cambio de cuadrilla (se apaga con el mismo aviso).
create or replace function privado.avisar_vehiculo(p_empresa uuid, p_vehiculo uuid, p_destinos uuid[], p_titulo text, p_cuerpo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_u uuid;
begin
  foreach v_u in array coalesce(p_destinos, '{}') loop
    if v_u is distinct from auth.uid() then
      perform privado.notificar(p_empresa, v_u, 'cuadrilla.cambio', p_titulo, p_cuerpo, null, 'vehiculos', p_vehiculo);
    end if;
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Lecturas (las de ADR 154, ahora con el vehículo)
-- -------------------------------------------------------------------------------------
create or replace function public.cuadrillas_del_dia(p_empresa uuid, p_fecha date)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if coalesce(privado.alcance_actual('cuadrillas.gestionar', p_empresa), 'propio') = 'propio' then
    raise exception 'No tenés permiso para ver las cuadrillas.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'fecha', p_fecha,
    'cuadrillas', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'numero', c.numero, 'creado_en', c.creado_en, 'desde_panel', c.desde_panel,
               'armada_por', privado.nombre_persona(c.creado_por), 'terminada_en', c.terminada_en,
               'vehiculo', privado.vehiculo_de(c.id, null, null),
               'integrantes', privado.integrantes_json(c.id, true)) order by c.numero)
      from public.cuadrillas c
      where c.empresa_id = p_empresa and c.fecha = p_fecha and privado.ve_cuadrilla(c.id)
        -- Las que no llegaron a armarse no se muestran.
        and (c.terminada_en is null or exists (select 1 from public.cuadrilla_integrantes i where i.cuadrilla_id = c.id and i.estado = 'confirmado'))),
      '[]'::jsonb),
    'sueltos', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.usuario_id, 'nombre', privado.nombre_persona(m.usuario_id),
               'vehiculo', privado.vehiculo_de(null, m.usuario_id, p_fecha))
             order by privado.nombre_persona(m.usuario_id))
      from public.membresias m
      where m.empresa_id = p_empresa and m.activo and privado.va_en_cuadrilla(p_empresa, m.usuario_id)
        and privado.gestiona_en_cuadrilla(p_empresa, m.usuario_id)
        and not exists (select 1 from public.cuadrilla_integrantes i
                        where i.empresa_id = p_empresa and i.usuario_id = m.usuario_id and i.fecha = p_fecha and i.hasta is null)),
      '[]'::jsonb),
    'vehiculos', privado.vehiculos_del_dia(p_empresa, p_fecha));
end;
$$;

create or replace function public.mi_cuadrilla(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_yo  uuid := auth.uid();
  v_hoy date := privado.hoy_ar();
begin
  if privado.alcance_actual('cuadrillas.gestionar', p_empresa) is distinct from 'propio' or not privado.va_en_cuadrilla(p_empresa, v_yo) then
    return jsonb_build_object('puede', false, 'cuadrillas', '[]'::jsonb, 'companeros', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'puede', true,
    'vehiculo', privado.vehiculo_de(null, v_yo, v_hoy),
    'vehiculos', privado.vehiculos_del_dia(p_empresa, v_hoy),
    'cuadrillas', coalesce((
      select jsonb_agg(jsonb_build_object('integrante_id', i.id, 'estado', i.estado, 'desde', i.desde, 'fecha', i.fecha,
               'cuadrilla_id', c.id, 'numero', c.numero, 'desde_panel', c.desde_panel, 'sumado_por', privado.nombre_persona(i.creado_por),
               'vehiculo', privado.vehiculo_de(c.id, null, null),
               'integrantes', privado.integrantes_json(c.id, false)) order by i.fecha, i.creado_en)
      from public.cuadrilla_integrantes i
      join public.cuadrillas c on c.id = i.cuadrilla_id
      where i.empresa_id = p_empresa and i.usuario_id = v_yo and i.fecha >= v_hoy and i.hasta is null), '[]'::jsonb),
    'companeros', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.usuario_id, 'nombre', privado.nombre_persona(m.usuario_id),
               'cuadrilla', (select c.numero from public.cuadrilla_integrantes i join public.cuadrillas c on c.id = i.cuadrilla_id
                              where i.empresa_id = p_empresa and i.usuario_id = m.usuario_id and i.fecha = v_hoy
                                and i.estado = 'confirmado' and i.hasta is null))
             order by privado.nombre_persona(m.usuario_id))
      from public.membresias m
      where m.empresa_id = p_empresa and m.activo and m.usuario_id <> v_yo and privado.va_en_cuadrilla(p_empresa, m.usuario_id)),
      '[]'::jsonb));
end;
$$;

-- Dónde está cada técnico ahora: última posición de hoy, visita abierta (Llegué o llegada automática) y su OT.
create or replace function public.cuadrillas_en_vivo(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz  constant text := 'America/Argentina/Buenos_Aires';
  v_ini timestamptz := (privado.hoy_ar()::timestamp at time zone v_tz);
begin
  if privado.alcance_actual('cuadrillas.ver_en_vivo', p_empresa) is null then
    raise exception 'No tenés permiso para ver dónde están los técnicos.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'lugares', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'marca', x.marca, 'clase', x.clase,
               'lat', x.lat, 'lng', x.lng, 'radio_m', x.radio_m) order by x.nombre)
      from (select l.id, l.nombre, l.marca, 'local' as clase, l.lat, l.lng, l.radio_m
              from public.locales l where l.empresa_id = p_empresa and l.activo and l.lat is not null and l.lng is not null
            union all
            select s.id, s.nombre, null, 'sitio', s.lat, s.lng, s.radio_m
              from public.sitios s where s.empresa_id = p_empresa and s.activo) x), '[]'::jsonb),
    'tecnicos', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.usuario_id, 'nombre', privado.nombre_persona(m.usuario_id),
               'lat', p.lat, 'lng', p.lng, 'registrada_en', p.registrada_en,
               'visita', case when v.tipo = 'llegada' then jsonb_build_object('local_id', v.local_id, 'desde', v.registrada_en) end,
               'orden', o.orden) order by privado.nombre_persona(m.usuario_id))
      from public.membresias m
      left join lateral (select u.lat, u.lng, u.registrada_en from public.ubicaciones_tecnico u
                          where u.empresa_id = p_empresa and u.usuario_id = m.usuario_id and u.registrada_en >= v_ini
                          order by u.registrada_en desc limit 1) p on true
      left join lateral (select w.tipo, w.local_id, w.registrada_en from public.visitas_local w
                          where w.empresa_id = p_empresa and w.usuario_id = m.usuario_id and w.registrada_en >= v_ini
                          order by w.registrada_en desc, w.recibida_en desc limit 1) v on true
      left join lateral (select jsonb_build_object('id', ot.id, 'numero', ot.numero, 'titulo', ot.titulo, 'local_id', ot.local_id,
                                  'en_curso', ot.estado = 'en_curso') as orden
                           from public.ordenes_trabajo ot
                           join public.ot_tecnicos t on t.ot_id = ot.id and t.usuario_id = m.usuario_id
                          where ot.empresa_id = p_empresa
                            and (ot.estado = 'en_curso'
                                 or (ot.estado in ('asignada', 'pausada') and (ot.programada_para at time zone v_tz)::date = privado.hoy_ar()))
                          order by (ot.estado = 'en_curso') desc, ot.programada_para nulls last, ot.numero limit 1) o on true
      where m.empresa_id = p_empresa and m.activo and privado.va_en_cuadrilla(p_empresa, m.usuario_id)
        and privado.tiene_permiso('cuadrillas.ver_en_vivo', p_empresa, null, m.usuario_id)), '[]'::jsonb),
    -- Pedidos que todavía no tienen técnico, por local.
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object('local_id', k.local_id, 'cantidad', k.n, 'desde', k.desde) order by k.desde)
      from (select t.local_id, count(*) as n, min(t.creado_en) as desde
              from public.tickets t
              join public.locales l on l.id = t.local_id and l.activo
             where t.empresa_id = p_empresa and t.estado in ('abierto', 'en_revision')
               and privado.tiene_permiso('tickets.ver', p_empresa, t.local_id)
             group by t.local_id) k), '[]'::jsonb));
end;
$$;

-- "Pedir ubicación" también para quien ve en vivo a ese técnico (el supervisor, con los que tiene a cargo).
create or replace function public.pedir_ubicacion(p_empresa uuid, p_usuario uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v_previo  public.pedidos_ubicacion;
  v_tokens  text[];
  v_estado  text;
  v_id      uuid;
begin
  if v_yo is null or p_usuario is null or not (privado.tiene_permiso('tecnicos.consultar_ubicacion', p_empresa)
       or privado.tiene_permiso('cuadrillas.ver_en_vivo', p_empresa, null, p_usuario)) then
    raise exception 'No podés pedir ubicaciones.' using errcode = '42501';
  end if;
  if p_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = p_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'Esa persona no está activa en la empresa.' using errcode = '22023';
  end if;
  if not privado.en_horario_seguimiento(p_empresa, p_usuario, now()) then
    raise exception 'Fuera del horario de seguimiento no se pide la ubicación.' using errcode = '22023';
  end if;

  select * into v_previo from public.pedidos_ubicacion
   where empresa_id = p_empresa and usuario_id = p_usuario and respondido_en is null
     and pedido_en > now() - interval '2 minutes'
   order by pedido_en desc limit 1;
  if found then
    return jsonb_build_object('id', v_previo.id, 'push_estado', v_previo.push_estado, 'repetido', true);
  end if;

  select array_agg(d.token order by d.registrado_en desc) into v_tokens
    from public.dispositivos_push d
   where d.empresa_id = p_empresa and d.usuario_id = p_usuario and d.activo and d.plataforma <> 'web';
  v_estado := case when v_tokens is null then 'sin_celular' else 'enviado' end;

  insert into public.pedidos_ubicacion (empresa_id, usuario_id, pedido_por, push_estado)
  values (p_empresa, p_usuario, v_yo, v_estado)
  returning id into v_id;

  -- Push de datos (sin título ni texto): lo recibe la tarea de fondo de la app, que manda la posición.
  if v_tokens is not null and to_regnamespace('net') is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := (select jsonb_agg(jsonb_build_object(
                 'to', t,
                 'priority', 'high',
                 '_contentAvailable', true,
                 'data', jsonb_build_object('tipo', 'ubicacion.pedido', 'pedido_id', v_id, 'empresa_id', p_empresa)))
               from unnest(v_tokens) t),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json'),
      timeout_milliseconds := 10000);
  end if;

  return jsonb_build_object('id', v_id, 'push_estado', v_estado, 'repetido', false);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Permisos de las plantillas (y sus copias) y privilegios
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values ('Administrador', 'cuadrillas.ver_en_vivo', 'empresa'), ('Coordinador', 'cuadrillas.ver_en_vivo', 'empresa'),
             ('Supervisor regional', 'cuadrillas.ver_en_vivo', 'locales_asignados'),
             ('Administrador', 'vehiculos.administrar', 'empresa'), ('Coordinador', 'vehiculos.administrar', 'empresa')) as v (rol, permiso, alcance)
join public.roles r on r.nombre = v.rol and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict (rol_id, permiso_codigo) do nothing;

revoke all on function privado.quien_lleva(public.vehiculo_usos) from public, anon, authenticated;
revoke all on function privado.vehiculo_de(uuid, uuid, date) from public, anon, authenticated;
revoke all on function privado.vehiculos_del_dia(uuid, date) from public, anon, authenticated;
revoke all on function privado.soltar_vehiculo() from public, anon, authenticated;
revoke all on function privado.vehiculo_del_integrante() from public, anon, authenticated;
revoke all on function privado.avisar_vehiculo(uuid, uuid, uuid[], text, text) from public, anon, authenticated;
revoke all on function public.asignar_vehiculo(uuid, uuid, uuid, uuid, date, uuid) from public, anon;
grant execute on function public.asignar_vehiculo(uuid, uuid, uuid, uuid, date, uuid) to authenticated;
revoke all on function public.cuadrillas_en_vivo(uuid) from public, anon;
grant execute on function public.cuadrillas_en_vivo(uuid) to authenticated;
revoke all on function public.pedir_ubicacion(uuid, uuid) from public, anon;
grant execute on function public.pedir_ubicacion(uuid, uuid) to authenticated;
