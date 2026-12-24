-- =====================================================================================
-- ADR 154 – Cuadrillas de técnicos (pedido del dueño, 22 al 24/12).
--
-- Técnicos que trabajan juntos en el día (casi siempre dos en una camioneta): se arma la cuadrilla y lo que uno carga
-- en el informe diario queda en el informe de todos, una sola vez.
--   · public.cuadrillas: una por día y número. Termina sola al terminar el día (la fecha), o antes si queda uno solo.
--   · public.cuadrilla_integrantes: quién, desde y hasta cuándo. Estados:
--       invitado   → le toca confirmar a él
--       espera     → pidió armar o sumarse y espera que un compañero confirme
--       confirmado → está en la cuadrilla (una sola por vez)
--       rechazado / cancelado → no llegó a estar
--     "Vigente" = hasta es null.
--   · public.tarea_participantes: los compañeros que comparten una tarea del informe diario (no se copia la tarea).
-- Permiso cuadrillas.gestionar: empresa (Administrador, Coordinador), locales asignados = técnicos a cargo
-- (Supervisor regional), propio (Técnico: arma la suya, se suma, cambia o sale). El encargado de local no lo tiene.
-- Solo se escribe con las funciones de abajo; nadie escribe directo en las tablas.
-- =====================================================================================

create table public.cuadrillas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  fecha           date not null,
  numero          integer not null check (numero > 0),
  -- La armó alguien que gestiona (panel) o un técnico (app).
  desde_panel     boolean not null default false,
  terminada_en    timestamptz,
  terminada_por   uuid,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  unique (empresa_id, fecha, numero)
);

create table public.cuadrilla_integrantes (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  cuadrilla_id    uuid not null references public.cuadrillas (id),
  usuario_id      uuid not null references public.usuarios (id),
  fecha           date not null,
  estado          text not null check (estado in ('invitado', 'espera', 'confirmado', 'rechazado', 'cancelado')),
  desde           timestamptz,
  hasta           timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  constraint cuadrilla_integrantes_desde check (estado <> 'confirmado' or desde is not null),
  constraint cuadrilla_integrantes_cerrado check (estado not in ('rechazado', 'cancelado') or hasta is not null)
);
create unique index cuadrilla_integrantes_vigente on public.cuadrilla_integrantes (cuadrilla_id, usuario_id) where hasta is null;
create unique index cuadrilla_integrantes_una_sola on public.cuadrilla_integrantes (empresa_id, usuario_id, fecha)
  where hasta is null and estado = 'confirmado';
create index cuadrilla_integrantes_dia_idx on public.cuadrilla_integrantes (empresa_id, fecha, usuario_id);

alter table public.tareas_diarias add column cuadrilla_id uuid references public.cuadrillas (id);
create index tareas_diarias_cuadrilla_idx on public.tareas_diarias (cuadrilla_id) where cuadrilla_id is not null;

create table public.tarea_participantes (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  tarea_id     uuid not null references public.tareas_diarias (id) on delete cascade,
  usuario_id   uuid not null references public.usuarios (id),
  creado_en    timestamptz not null default now(),
  creado_por   uuid default auth.uid(),
  unique (tarea_id, usuario_id)
);
create index tarea_participantes_usuario_idx on public.tarea_participantes (empresa_id, usuario_id);

create trigger antes_de_guardar before insert or update on public.cuadrillas for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.cuadrilla_integrantes for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.cuadrillas for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.cuadrilla_integrantes for each row execute function privado.auditar();
create trigger auditar after insert or delete on public.tarea_participantes for each row execute function privado.auditar();

-- -------------------------------------------------------------------------------------
-- Quién ve y quién gestiona
-- -------------------------------------------------------------------------------------
-- Puede andar en cuadrilla: técnico activo que no gestiona cuadrillas ajenas (un supervisor también ejecuta OT).
create or replace function privado.va_en_cuadrilla(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.es_tecnico(p_usuario, p_empresa) and not exists (
    select 1 from public.membresias m
    join public.rol_permisos rp on rp.rol_id = m.rol_id and rp.permiso_codigo = 'cuadrillas.gestionar' and rp.alcance <> 'propio'
    where m.empresa_id = p_empresa and m.usuario_id = p_usuario and m.activo);
$$;

-- Quien está conectado gestiona a ese técnico (toda la empresa o a su cargo). El alcance propio no gestiona a nadie.
create or replace function privado.gestiona_en_cuadrilla(p_empresa uuid, p_usuario uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(privado.alcance_actual('cuadrillas.gestionar', p_empresa) <> 'propio', false)
     and privado.tiene_permiso('cuadrillas.gestionar', p_empresa, null, p_usuario);
$$;

create or replace function privado.ve_cuadrilla(p_cuadrilla uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.cuadrilla_integrantes i
                 where i.cuadrilla_id = p_cuadrilla
                   and privado.tiene_permiso('cuadrillas.gestionar', i.empresa_id, null, i.usuario_id));
$$;

create or replace function privado.participa_tarea(p_tarea uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.tarea_participantes p where p.tarea_id = p_tarea and p.usuario_id = auth.uid());
$$;

-- La tarea la comparte alguien cuyo informe puede ver quien está conectado.
create or replace function privado.ve_tarea_compartida(p_tarea uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.tarea_participantes p
                 where p.tarea_id = p_tarea and privado.tiene_permiso('informe_diario.ver', p.empresa_id, null, p.usuario_id));
$$;

alter table public.cuadrillas enable row level security;
alter table public.cuadrilla_integrantes enable row level security;
alter table public.tarea_participantes enable row level security;

create policy cuadrillas_ver on public.cuadrillas for select to authenticated using (privado.ve_cuadrilla(id));
create policy cuadrilla_integrantes_ver on public.cuadrilla_integrantes for select to authenticated
  using (privado.ve_cuadrilla(cuadrilla_id));
create policy tarea_participantes_ver on public.tarea_participantes for select to authenticated
  using (privado.tiene_permiso('informe_diario.ver', empresa_id, null, usuario_id));

revoke all on public.cuadrillas, public.cuadrilla_integrantes, public.tarea_participantes from anon, authenticated;
grant select on public.cuadrillas, public.cuadrilla_integrantes, public.tarea_participantes to authenticated;

-- Las tareas compartidas las ven y corrigen todos los que la hicieron; borrarla, solo quien la cargó.
drop policy tareas_diarias_ver on public.tareas_diarias;
create policy tareas_diarias_ver on public.tareas_diarias for select to authenticated
  using (privado.tiene_permiso('informe_diario.ver', empresa_id, null, usuario_id) or privado.ve_tarea_compartida(id));
drop policy tareas_diarias_editar on public.tareas_diarias;
create policy tareas_diarias_editar on public.tareas_diarias for update to authenticated
  using ((usuario_id = (select auth.uid()) or privado.participa_tarea(id))
         and privado.tiene_permiso('informe_diario.cargar', empresa_id, null, (select auth.uid()))
         and fecha >= privado.hoy_ar() - 1)
  with check (fecha between privado.hoy_ar() - 1 and privado.hoy_ar());

-- -------------------------------------------------------------------------------------
-- La tarea queda en la cuadrilla en la que estaba quien la cargó, y la comparten los que estaban confirmados.
-- -------------------------------------------------------------------------------------
create or replace function privado.tarea_en_cuadrilla()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.cuadrilla_id := old.cuadrilla_id;
    -- Una tarea compartida no cambia de día: movería el informe de los demás.
    if new.fecha <> old.fecha and exists (select 1 from public.tarea_participantes p where p.tarea_id = old.id) then
      raise exception 'Una tarea de cuadrilla no cambia de día.' using errcode = '22023';
    end if;
  else
    new.cuadrilla_id := (select i.cuadrilla_id from public.cuadrilla_integrantes i
                         where i.empresa_id = new.empresa_id and i.usuario_id = new.usuario_id and i.fecha = new.fecha
                           and i.estado = 'confirmado' and i.hasta is null);
  end if;
  return new;
end;
$$;
create trigger en_cuadrilla before insert or update on public.tareas_diarias
  for each row execute function privado.tarea_en_cuadrilla();

create or replace function privado.compartir_tarea()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.cuadrilla_id is not null then
    insert into public.tarea_participantes (empresa_id, tarea_id, usuario_id)
    select new.empresa_id, new.id, i.usuario_id
    from public.cuadrilla_integrantes i
    where i.cuadrilla_id = new.cuadrilla_id and i.estado = 'confirmado' and i.hasta is null and i.usuario_id <> new.usuario_id;
  end if;
  return null;
end;
$$;
create trigger compartir after insert on public.tareas_diarias
  for each row execute function privado.compartir_tarea();

-- -------------------------------------------------------------------------------------
-- Ayudas internas
-- -------------------------------------------------------------------------------------
create or replace function privado.nombre_persona(p_usuario uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), '') from public.usuarios u where u.id = p_usuario), 'Sin nombre');
$$;

-- "Juan Pérez, Pedro Gómez": los vigentes de la cuadrilla, menos uno.
create or replace function privado.nombres_cuadrilla(p_cuadrilla uuid, p_menos uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select string_agg(privado.nombre_persona(i.usuario_id), ', ' order by privado.nombre_persona(i.usuario_id))
  from public.cuadrilla_integrantes i
  where i.cuadrilla_id = p_cuadrilla and i.hasta is null and i.usuario_id is distinct from p_menos;
$$;

create or replace function privado.avisar_cuadrilla(
  p_empresa uuid, p_cuadrilla uuid, p_destinos uuid[], p_tipo text, p_titulo text, p_cuerpo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_u uuid;
begin
  foreach v_u in array coalesce(p_destinos, '{}') loop
    if v_u is distinct from auth.uid() then
      perform privado.notificar(p_empresa, v_u, p_tipo, p_titulo, p_cuerpo, null, 'cuadrillas', p_cuadrilla);
    end if;
  end loop;
end;
$$;

-- Aviso a quien gestiona a ese técnico (coordinadores; supervisor que lo tiene a cargo).
create or replace function privado.avisar_gestores_cuadrilla(
  p_empresa uuid, p_tecnico uuid, p_cuadrilla uuid, p_titulo text, p_cuerpo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_u uuid;
begin
  for v_u in
    select distinct m.usuario_id
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles r         on r.id = m.rol_id and r.activo
    join public.rol_permisos rp on rp.rol_id = r.id and rp.permiso_codigo = 'cuadrillas.gestionar'
    where m.empresa_id = p_empresa and m.activo and m.usuario_id is distinct from auth.uid()
      and (rp.alcance = 'empresa'
           or (rp.alcance = 'locales_asignados' and exists (
                 select 1 from public.membresia_tecnicos mt where mt.membresia_id = m.id and mt.tecnico_id = p_tecnico)))
  loop
    perform privado.notificar(p_empresa, v_u, 'cuadrilla.gestion', p_titulo, p_cuerpo, '/admin/tecnicos/cuadrillas',
      'cuadrillas', p_cuadrilla);
  end loop;
end;
$$;

-- Los cambios de cuadrillas de un día van de a uno (dos confirmaciones a la vez no arman dos cuadrillas).
create or replace function privado.trabar_cuadrillas(p_empresa uuid, p_fecha date)
returns void
language sql security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('cuadrillas ' || p_empresa || ' ' || p_fecha, 0));
$$;

-- Cierra a un integrante; si queda uno solo, termina la cuadrilla. Devuelve true si terminó.
create or replace function privado.cerrar_integrante(p_id uuid, p_estado text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_c uuid;
begin
  update public.cuadrilla_integrantes
     set hasta = clock_timestamp(), estado = case when estado = 'confirmado' then estado else p_estado end
   where id = p_id and hasta is null
  returning cuadrilla_id into v_c;
  if v_c is null then
    return false;
  end if;
  if (select count(*) from public.cuadrilla_integrantes where cuadrilla_id = v_c and hasta is null) >= 2 then
    return false;
  end if;
  update public.cuadrilla_integrantes
     set hasta = clock_timestamp(), estado = case when estado = 'confirmado' then estado else 'cancelado' end
   where cuadrilla_id = v_c and hasta is null;
  update public.cuadrillas set terminada_en = clock_timestamp(), terminada_por = auth.uid() where id = v_c and terminada_en is null;
  return true;
end;
$$;

-- Saca a un técnico de lo que tenga vigente ese día (menos la cuadrilla indicada) y les avisa a los que quedan.
create or replace function privado.sacar_de_otras_cuadrillas(p_empresa uuid, p_usuario uuid, p_fecha date, p_menos uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  r         record;
  v_quedan  uuid[];
  v_termino boolean;
  v_salio   boolean := false;
begin
  for r in
    select i.* from public.cuadrilla_integrantes i
    where i.empresa_id = p_empresa and i.usuario_id = p_usuario and i.fecha = p_fecha and i.hasta is null
      and i.cuadrilla_id is distinct from p_menos
    order by i.creado_en
  loop
    select array_agg(x.usuario_id) into v_quedan from public.cuadrilla_integrantes x
     where x.cuadrilla_id = r.cuadrilla_id and x.hasta is null and x.usuario_id <> p_usuario;
    v_termino := privado.cerrar_integrante(r.id, 'cancelado');
    v_salio := v_salio or r.estado = 'confirmado';
    perform privado.avisar_cuadrilla(p_empresa, r.cuadrilla_id, v_quedan, 'cuadrilla.cambio',
      privado.nombre_persona(p_usuario) || ' ya no está en tu cuadrilla',
      case when v_termino then 'La cuadrilla terminó: lo que cargues desde ahora queda solo en tu informe.'
           else 'Pasó a otra cuadrilla. Vos seguís con los demás.' end);
  end loop;
  return v_salio;
end;
$$;

-- Pasa a confirmado: sale de la anterior y comparte lo que la cuadrilla cargó desde que lo sumaron.
create or replace function privado.confirmar_integrante(p_id uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v       public.cuadrilla_integrantes;
  v_desde timestamptz;
  v_salio boolean;
begin
  select * into v from public.cuadrilla_integrantes where id = p_id;
  v_salio := privado.sacar_de_otras_cuadrillas(v.empresa_id, v.usuario_id, v.fecha, v.cuadrilla_id);
  -- Si hoy estuvo en otra después de que lo sumaran, cuenta desde que salió de esa.
  select greatest(v.creado_en, max(x.hasta)) into v_desde
    from public.cuadrilla_integrantes x
   where x.empresa_id = v.empresa_id and x.usuario_id = v.usuario_id and x.fecha = v.fecha and x.estado = 'confirmado' and x.id <> v.id;
  update public.cuadrilla_integrantes set estado = 'confirmado', desde = v_desde where id = p_id;
  insert into public.tarea_participantes (empresa_id, tarea_id, usuario_id)
  select t.empresa_id, t.id, v.usuario_id
  from public.tareas_diarias t
  where t.cuadrilla_id = v.cuadrilla_id and t.fecha = v.fecha and t.creado_en >= v_desde and t.usuario_id <> v.usuario_id
  on conflict (tarea_id, usuario_id) do nothing;
  return v_salio;
end;
$$;

create or replace function privado.nueva_cuadrilla(p_empresa uuid, p_fecha date, p_desde_panel boolean)
returns uuid
language sql security definer
set search_path = ''
as $$
  insert into public.cuadrillas (empresa_id, fecha, numero, desde_panel)
  select p_empresa, p_fecha, coalesce(max(c.numero), 0) + 1, p_desde_panel
  from public.cuadrillas c where c.empresa_id = p_empresa and c.fecha = p_fecha
  returning id;
$$;

-- "hoy", "mañana" o "el 28/12".
create or replace function privado.dia_de_cuadrilla(p_fecha date)
returns text
language sql stable
set search_path = ''
as $$
  select case p_fecha - privado.hoy_ar() when 0 then 'Hoy' when 1 then 'Mañana' else 'El ' || to_char(p_fecha, 'DD/MM') end;
$$;

-- -------------------------------------------------------------------------------------
-- Armar
-- -------------------------------------------------------------------------------------
create or replace function public.armar_cuadrilla(p_empresa uuid, p_tecnicos uuid[], p_fecha date default null)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v_alcance public.alcance_permiso := privado.alcance_actual('cuadrillas.gestionar', p_empresa);
  v_fecha   date := coalesce(p_fecha, privado.hoy_ar());
  v_panel   boolean;
  v_lista   uuid[];
  v_u       uuid;
  v_id      uuid;
  v_previa  uuid;
  v_invito  uuid;
begin
  if v_alcance is null then
    raise exception 'No tenés permiso para armar cuadrillas.' using errcode = '42501';
  end if;
  v_panel := v_alcance <> 'propio';
  select array_agg(distinct t) into v_lista from unnest(p_tecnicos) t where t is not null and (v_panel or t <> v_yo);
  if v_fecha < privado.hoy_ar() or v_fecha > privado.hoy_ar() + 31 then
    raise exception 'Elegí un día desde hoy hasta 31 días más adelante.' using errcode = '22023';
  end if;
  if coalesce(array_length(v_lista, 1), 0) < (case when v_panel then 2 else 1 end) then
    raise exception 'Elegí con quién va.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_lista) t where not privado.va_en_cuadrilla(p_empresa, t)) then
    raise exception 'Uno de los elegidos no es técnico activo de la empresa.' using errcode = '22023';
  end if;
  perform privado.trabar_cuadrillas(p_empresa, v_fecha);

  if v_panel then
    if exists (select 1 from unnest(v_lista) t where not privado.gestiona_en_cuadrilla(p_empresa, t)) then
      raise exception 'Solo podés armar cuadrillas con tus técnicos a cargo.' using errcode = '42501';
    end if;
    foreach v_u in array v_lista loop
      perform privado.sacar_de_otras_cuadrillas(p_empresa, v_u, v_fecha, null);
    end loop;
    v_id := privado.nueva_cuadrilla(p_empresa, v_fecha, true);
    insert into public.cuadrilla_integrantes (empresa_id, cuadrilla_id, usuario_id, fecha, estado)
    select p_empresa, v_id, t, v_fecha, 'invitado' from unnest(v_lista) t;
    foreach v_u in array v_lista loop
      perform privado.avisar_cuadrilla(p_empresa, v_id, array[v_u], 'cuadrilla.invitacion',
        privado.dia_de_cuadrilla(v_fecha) || ' estás en cuadrilla con ' || privado.nombres_cuadrilla(v_id, v_u),
        'La armó ' || privado.nombre_persona(v_yo) || '. Entrá a Inicio y confirmala.');
    end loop;
    return v_id;
  end if;

  -- Un técnico: la suya y para hoy.
  if v_fecha <> privado.hoy_ar() then
    raise exception 'Desde la app se arma la cuadrilla de hoy.' using errcode = '22023';
  end if;
  if not privado.va_en_cuadrilla(p_empresa, v_yo) then
    raise exception 'No tenés permiso para armar cuadrillas.' using errcode = '42501';
  end if;
  -- El compañero ya lo había sumado: los dos se eligieron, queda confirmada.
  if array_length(v_lista, 1) = 1 then
    select i.id, i.cuadrilla_id into v_invito, v_previa
      from public.cuadrilla_integrantes i
      join public.cuadrillas c on c.id = i.cuadrilla_id
     where i.empresa_id = p_empresa and i.usuario_id = v_yo and i.fecha = v_fecha and i.estado = 'invitado' and i.hasta is null
       and exists (select 1 from public.cuadrilla_integrantes x where x.cuadrilla_id = i.cuadrilla_id and x.usuario_id = v_lista[1] and x.hasta is null)
     order by i.creado_en desc limit 1;
    if v_invito is not null then
      perform public.responder_cuadrilla(v_invito, true);
      return v_previa;
    end if;
  end if;
  -- Un pedido anterior que quedó sin respuesta se reemplaza.
  for v_invito in select i.id from public.cuadrilla_integrantes i
                  where i.empresa_id = p_empresa and i.usuario_id = v_yo and i.fecha = v_fecha and i.estado = 'espera' and i.hasta is null loop
    perform privado.cerrar_integrante(v_invito, 'cancelado');
  end loop;
  -- Si todos los elegidos ya están juntos, se pide entrar a esa cuadrilla.
  select x.cuadrilla_id into v_previa
    from public.cuadrilla_integrantes x
   where x.empresa_id = p_empresa and x.fecha = v_fecha and x.estado = 'confirmado' and x.hasta is null and x.usuario_id = any (v_lista)
   group by x.cuadrilla_id
  having count(*) = array_length(v_lista, 1);
  if v_previa is not null then
    if exists (select 1 from public.cuadrilla_integrantes i where i.cuadrilla_id = v_previa and i.usuario_id = v_yo and i.hasta is null) then
      raise exception 'Ya estás en esa cuadrilla.' using errcode = '22023';
    end if;
    insert into public.cuadrilla_integrantes (empresa_id, cuadrilla_id, usuario_id, fecha, estado)
    values (p_empresa, v_previa, v_yo, v_fecha, 'espera');
    perform privado.avisar_cuadrilla(p_empresa, v_previa,
      (select array_agg(i.usuario_id) from public.cuadrilla_integrantes i where i.cuadrilla_id = v_previa and i.estado = 'confirmado' and i.hasta is null),
      'cuadrilla.invitacion', privado.nombre_persona(v_yo) || ' quiere sumarse a tu cuadrilla', 'Entrá a Inicio y confirmá si está con vos.');
    return v_previa;
  end if;
  v_id := privado.nueva_cuadrilla(p_empresa, v_fecha, false);
  insert into public.cuadrilla_integrantes (empresa_id, cuadrilla_id, usuario_id, fecha, estado)
  values (p_empresa, v_id, v_yo, v_fecha, 'espera');
  insert into public.cuadrilla_integrantes (empresa_id, cuadrilla_id, usuario_id, fecha, estado)
  select p_empresa, v_id, t, v_fecha, 'invitado' from unnest(v_lista) t;
  perform privado.avisar_cuadrilla(p_empresa, v_id, v_lista, 'cuadrilla.invitacion',
    privado.nombre_persona(v_yo) || ' dice que hoy trabaja con vos', 'Entrá a Inicio y confirmá si están juntos.');
  return v_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Sumar (desde el panel: también mueve; desde la app: invita)
-- -------------------------------------------------------------------------------------
create or replace function public.sumar_a_cuadrilla(p_cuadrilla uuid, p_tecnicos uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v         public.cuadrillas;
  v_panel   boolean;
  v_u       uuid;
begin
  select * into v from public.cuadrillas where id = p_cuadrilla;
  if v.id is null or not privado.ve_cuadrilla(v.id) then
    raise exception 'No encontramos esa cuadrilla.' using errcode = '42501';
  end if;
  perform privado.trabar_cuadrillas(v.empresa_id, v.fecha);
  select * into v from public.cuadrillas where id = p_cuadrilla;
  if v.terminada_en is not null or v.fecha < privado.hoy_ar() then
    raise exception 'Esa cuadrilla ya terminó.' using errcode = '22023';
  end if;
  v_panel := privado.alcance_actual('cuadrillas.gestionar', v.empresa_id) <> 'propio';
  if not v_panel and not exists (select 1 from public.cuadrilla_integrantes i
                                 where i.cuadrilla_id = v.id and i.usuario_id = v_yo and i.estado = 'confirmado' and i.hasta is null) then
    raise exception 'Solo suma gente quien está en la cuadrilla.' using errcode = '42501';
  end if;
  if coalesce(array_length(p_tecnicos, 1), 0) = 0 then
    raise exception 'Elegí a quién sumar.' using errcode = '22023';
  end if;
  for v_u in select distinct t from unnest(p_tecnicos) t loop
    if not privado.va_en_cuadrilla(v.empresa_id, v_u) then
      raise exception 'Uno de los elegidos no es técnico activo de la empresa.' using errcode = '22023';
    end if;
    if v_panel and not privado.gestiona_en_cuadrilla(v.empresa_id, v_u) then
      raise exception 'Solo podés mover a tus técnicos a cargo.' using errcode = '42501';
    end if;
    continue when exists (select 1 from public.cuadrilla_integrantes i where i.cuadrilla_id = v.id and i.usuario_id = v_u and i.hasta is null);
    if v_panel then
      perform privado.sacar_de_otras_cuadrillas(v.empresa_id, v_u, v.fecha, v.id);
    end if;
    insert into public.cuadrilla_integrantes (empresa_id, cuadrilla_id, usuario_id, fecha, estado)
    values (v.empresa_id, v.id, v_u, v.fecha, 'invitado');
    perform privado.avisar_cuadrilla(v.empresa_id, v.id, array[v_u], 'cuadrilla.invitacion',
      privado.dia_de_cuadrilla(v.fecha) || ' estás en cuadrilla con ' || privado.nombres_cuadrilla(v.id, v_u),
      'Te sumó ' || privado.nombre_persona(v_yo) || '. Entrá a Inicio y confirmala.');
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Responder: el invitado por sí mismo; el que está en espera, un compañero confirmado (o quien lo gestiona)
-- -------------------------------------------------------------------------------------
create or replace function public.responder_cuadrilla(p_integrante uuid, p_acepta boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v         public.cuadrilla_integrantes;
  v_c       public.cuadrillas;
  v_nombre  text;
  v_quedan  uuid[];
  v_salio   boolean;
  v_termino boolean;
  r         record;
begin
  select * into v from public.cuadrilla_integrantes where id = p_integrante;
  if v.id is null or not privado.ve_cuadrilla(v.cuadrilla_id) then
    raise exception 'No encontramos ese pedido.' using errcode = '42501';
  end if;
  perform privado.trabar_cuadrillas(v.empresa_id, v.fecha);
  select * into v from public.cuadrilla_integrantes where id = p_integrante;
  if v.hasta is not null or v.fecha < privado.hoy_ar() then
    raise exception 'Ese pedido ya no está. Actualizá la pantalla.' using errcode = '22023';
  end if;
  if v.estado = 'confirmado' then
    return;
  end if;
  if v.estado = 'invitado' and v.usuario_id <> v_yo then
    raise exception 'Lo tiene que confirmar el técnico.' using errcode = '42501';
  end if;
  if v.estado = 'espera' and not (
       privado.gestiona_en_cuadrilla(v.empresa_id, v.usuario_id)
       or (v.usuario_id <> v_yo and exists (select 1 from public.cuadrilla_integrantes i
             where i.cuadrilla_id = v.cuadrilla_id and i.usuario_id = v_yo and i.estado = 'confirmado' and i.hasta is null))) then
    raise exception 'Lo tiene que confirmar un compañero.' using errcode = '42501';
  end if;
  select * into v_c from public.cuadrillas where id = v.cuadrilla_id;
  v_nombre := privado.nombre_persona(v.usuario_id);
  select array_agg(i.usuario_id) into v_quedan from public.cuadrilla_integrantes i
   where i.cuadrilla_id = v.cuadrilla_id and i.hasta is null and i.usuario_id <> v.usuario_id;

  if p_acepta then
    v_salio := privado.confirmar_integrante(v.id);
    if v_salio then
      perform privado.avisar_gestores_cuadrilla(v.empresa_id, v.usuario_id, v.cuadrilla_id, v_nombre || ' cambió de cuadrilla',
        'Ahora está en la Cuadrilla ' || v_c.numero || ' con ' || privado.nombres_cuadrilla(v.cuadrilla_id, v.usuario_id) || '.');
    end if;
    if v.estado = 'espera' then
      perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, array[v.usuario_id], 'cuadrilla.cambio',
        'Ya estás en la Cuadrilla ' || v_c.numero, 'Estás con ' || privado.nombres_cuadrilla(v.cuadrilla_id, v.usuario_id) || '.');
      return;
    end if;
    -- Quien la armó desde la app queda confirmado con la primera respuesta.
    for r in select i.* from public.cuadrilla_integrantes i
              where i.cuadrilla_id = v.cuadrilla_id and i.usuario_id = v_c.creado_por and i.estado = 'espera' and i.hasta is null loop
      if privado.confirmar_integrante(r.id) then
        perform privado.avisar_gestores_cuadrilla(v.empresa_id, r.usuario_id, v.cuadrilla_id,
          privado.nombre_persona(r.usuario_id) || ' cambió de cuadrilla',
          'Ahora está en la Cuadrilla ' || v_c.numero || ' con ' || privado.nombres_cuadrilla(v.cuadrilla_id, r.usuario_id) || '.');
      end if;
    end loop;
    perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, v_quedan, 'cuadrilla.cambio',
      v_nombre || ' confirmó la cuadrilla', 'Desde ahora, lo que cargue cualquiera queda en el informe de todos.');
    return;
  end if;

  v_termino := privado.cerrar_integrante(v.id, 'rechazado');
  if v.estado = 'espera' then
    perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, array[v.usuario_id], 'cuadrilla.cambio',
      privado.nombre_persona(v_yo) || ' dice que no está con vos', 'No quedaste en esa cuadrilla.');
    return;
  end if;
  perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, v_quedan, 'cuadrilla.cambio',
    v_nombre || ' dice que no está con vos',
    case when v_termino then 'La cuadrilla no quedó armada.' else 'Vos seguís con los demás.' end);
  if v_c.desde_panel then
    perform privado.avisar_gestores_cuadrilla(v.empresa_id, v.usuario_id, v.cuadrilla_id, v_nombre || ' no confirmó la cuadrilla',
      'Dice que no está en la Cuadrilla ' || v_c.numero || '.');
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Salir (el técnico) o sacar (quien lo gestiona)
-- -------------------------------------------------------------------------------------
create or replace function public.salir_de_cuadrilla(p_integrante uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_yo      uuid := auth.uid();
  v         public.cuadrilla_integrantes;
  v_numero  integer;
  v_nombre  text;
  v_quedan  uuid[];
  v_termino boolean;
begin
  select * into v from public.cuadrilla_integrantes where id = p_integrante;
  if v.id is null or not (v.usuario_id = v_yo or privado.gestiona_en_cuadrilla(v.empresa_id, v.usuario_id)) then
    raise exception 'No tenés permiso para sacar a esa persona.' using errcode = '42501';
  end if;
  perform privado.trabar_cuadrillas(v.empresa_id, v.fecha);
  select * into v from public.cuadrilla_integrantes where id = p_integrante;
  if v.hasta is not null or v.fecha < privado.hoy_ar() then
    raise exception 'Ya no está en esa cuadrilla. Actualizá la pantalla.' using errcode = '22023';
  end if;
  select numero into v_numero from public.cuadrillas where id = v.cuadrilla_id;
  v_nombre := privado.nombre_persona(v.usuario_id);
  select array_agg(i.usuario_id) into v_quedan from public.cuadrilla_integrantes i
   where i.cuadrilla_id = v.cuadrilla_id and i.hasta is null and i.usuario_id <> v.usuario_id;
  v_termino := privado.cerrar_integrante(v.id, 'cancelado');
  perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, v_quedan, 'cuadrilla.cambio',
    v_nombre || ' salió de la cuadrilla',
    case when v_termino then 'La cuadrilla terminó: lo que cargues desde ahora queda solo en tu informe.'
         else 'Vos seguís con los demás.' end);
  if v.usuario_id = v_yo then
    if v.estado = 'confirmado' then
      perform privado.avisar_gestores_cuadrilla(v.empresa_id, v.usuario_id, v.cuadrilla_id, v_nombre || ' salió de la cuadrilla',
        'Salió de la Cuadrilla ' || v_numero || ' a las ' || to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') || '.');
    end if;
  else
    perform privado.avisar_cuadrilla(v.empresa_id, v.cuadrilla_id, array[v.usuario_id], 'cuadrilla.cambio',
      'Ya no estás en la Cuadrilla ' || v_numero, 'Te sacó ' || privado.nombre_persona(v_yo) || '. Lo que cargues desde ahora queda solo en tu informe.');
  end if;
end;
$$;

create or replace function public.terminar_cuadrilla(p_cuadrilla uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v        public.cuadrillas;
  v_todos  uuid[];
begin
  select * into v from public.cuadrillas where id = p_cuadrilla;
  if v.id is null or not privado.ve_cuadrilla(v.id) then
    raise exception 'No encontramos esa cuadrilla.' using errcode = '42501';
  end if;
  perform privado.trabar_cuadrillas(v.empresa_id, v.fecha);
  select * into v from public.cuadrillas where id = p_cuadrilla;
  if v.terminada_en is not null or v.fecha < privado.hoy_ar() then
    raise exception 'Esa cuadrilla ya terminó.' using errcode = '22023';
  end if;
  select array_agg(i.usuario_id) into v_todos from public.cuadrilla_integrantes i where i.cuadrilla_id = v.id and i.hasta is null;
  if exists (select 1 from unnest(v_todos) t where not privado.gestiona_en_cuadrilla(v.empresa_id, t)) then
    raise exception 'En esa cuadrilla hay técnicos que no tenés a cargo.' using errcode = '42501';
  end if;
  update public.cuadrilla_integrantes
     set hasta = clock_timestamp(), estado = case when estado = 'confirmado' then estado else 'cancelado' end
   where cuadrilla_id = v.id and hasta is null;
  update public.cuadrillas set terminada_en = clock_timestamp(), terminada_por = auth.uid() where id = v.id;
  perform privado.avisar_cuadrilla(v.empresa_id, v.id, v_todos, 'cuadrilla.cambio', 'Terminó la Cuadrilla ' || v.numero,
    'La terminó ' || privado.nombre_persona(auth.uid()) || '. Lo que cargues desde ahora queda solo en tu informe.');
end;
$$;

-- "No estuve en esta tarea": sale solo de su informe.
create or replace function public.salir_de_tarea(p_tarea uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.tarea_participantes p
   using public.tareas_diarias t
   where t.id = p.tarea_id and p.tarea_id = p_tarea and p.usuario_id = auth.uid() and t.fecha >= privado.hoy_ar() - 1;
  if not found then
    raise exception 'Esa tarea ya no se puede sacar de tu informe.' using errcode = '22023';
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Lecturas
-- -------------------------------------------------------------------------------------
create or replace function privado.integrantes_json(p_cuadrilla uuid, p_con_cerrados boolean)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', i.id, 'usuario_id', i.usuario_id, 'nombre', privado.nombre_persona(i.usuario_id), 'estado', i.estado,
           'desde', i.desde, 'hasta', i.hasta,
           'gestionable', privado.gestiona_en_cuadrilla(i.empresa_id, i.usuario_id))
         order by i.hasta is not null, privado.nombre_persona(i.usuario_id), i.desde), '[]'::jsonb)
  from public.cuadrilla_integrantes i
  where i.cuadrilla_id = p_cuadrilla and (i.hasta is null or (p_con_cerrados and i.estado = 'confirmado'));
$$;

-- El panel: las cuadrillas de un día y los técnicos sin cuadrilla.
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
               'integrantes', privado.integrantes_json(c.id, true)) order by c.numero)
      from public.cuadrillas c
      where c.empresa_id = p_empresa and c.fecha = p_fecha and privado.ve_cuadrilla(c.id)
        -- Las que no llegaron a armarse no se muestran.
        and (c.terminada_en is null or exists (select 1 from public.cuadrilla_integrantes i where i.cuadrilla_id = c.id and i.estado = 'confirmado'))),
      '[]'::jsonb),
    'sueltos', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.usuario_id, 'nombre', privado.nombre_persona(m.usuario_id))
             order by privado.nombre_persona(m.usuario_id))
      from public.membresias m
      where m.empresa_id = p_empresa and m.activo and privado.va_en_cuadrilla(p_empresa, m.usuario_id)
        and privado.gestiona_en_cuadrilla(p_empresa, m.usuario_id)
        and not exists (select 1 from public.cuadrilla_integrantes i
                        where i.empresa_id = p_empresa and i.usuario_id = m.usuario_id and i.fecha = p_fecha and i.hasta is null)),
      '[]'::jsonb));
end;
$$;

-- La app: mis cuadrillas de hoy en adelante y con quién puedo armar.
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
    'cuadrillas', coalesce((
      select jsonb_agg(jsonb_build_object('integrante_id', i.id, 'estado', i.estado, 'desde', i.desde, 'fecha', i.fecha,
               'cuadrilla_id', c.id, 'numero', c.numero, 'desde_panel', c.desde_panel, 'sumado_por', privado.nombre_persona(i.creado_por),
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

-- -------------------------------------------------------------------------------------
-- Informe diario con lo de la cuadrilla
-- -------------------------------------------------------------------------------------
create or replace function public.crear_solicitud_de_tarea(
  p_empresa uuid, p_tarea uuid, p_categoria public.categoria_solicitud,
  p_urgente boolean, p_motivo text, p_items jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.tareas_diarias t
                 where t.id = p_tarea and t.empresa_id = p_empresa and (t.usuario_id = auth.uid() or privado.participa_tarea(t.id))) then
    raise exception 'Esa tarea no es tuya.' using errcode = '42501';
  end if;
  v_id := public.crear_solicitud(p_empresa, p_categoria, null, null, null, p_urgente, p_motivo, p_items);
  update public.solicitudes set tarea_id = p_tarea where id = v_id;
  return v_id;
end;
$$;
revoke all on function public.crear_solicitud_de_tarea(uuid, uuid, public.categoria_solicitud, boolean, text, jsonb) from public, anon;
grant execute on function public.crear_solicitud_de_tarea(uuid, uuid, public.categoria_solicitud, boolean, text, jsonb) to authenticated;

create or replace function public.informe_diario(p_empresa uuid, p_usuario uuid, p_fecha date)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
begin
  if not privado.tiene_permiso('informe_diario.ver', p_empresa, null, p_usuario) then
    raise exception 'No tenés permiso para ver este informe.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'fecha', p_fecha,
    'tecnico', (select coalesce(nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre')
                from public.usuarios u where u.id = p_usuario),
    'tareas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'local_id', t.local_id, 'local', l.nombre, 'lugar', t.lugar,
               'descripcion', t.descripcion, 'version', t.version, 'creado_en', t.creado_en,
               'materiales', t.materiales,
               -- Tarea de cuadrilla (ADR 154): quién la cargó (null = él) y con quiénes la hizo.
               'cargada_por', case when t.usuario_id <> p_usuario then privado.nombre_persona(t.usuario_id) end,
               'con', coalesce((select jsonb_agg(privado.nombre_persona(x.u) order by privado.nombre_persona(x.u))
                                from (select t.usuario_id as u union
                                      select p.usuario_id from public.tarea_participantes p where p.tarea_id = t.id) x
                                where x.u <> p_usuario), '[]'::jsonb)) order by t.creado_en)
      from public.tareas_diarias t
      left join public.locales l on l.id = t.local_id
      where t.empresa_id = p_empresa and t.fecha = p_fecha
        and (t.usuario_id = p_usuario
             or exists (select 1 from public.tarea_participantes p where p.tarea_id = t.id and p.usuario_id = p_usuario))), '[]'::jsonb),
    -- Con quién anduvo y en qué horario (ADR 154).
    'cuadrillas', coalesce((
      select jsonb_agg(jsonb_build_object('numero', c.numero, 'desde', i.desde, 'hasta', i.hasta,
               'con', coalesce((select jsonb_agg(distinct privado.nombre_persona(x.usuario_id))
                                from public.cuadrilla_integrantes x
                                where x.cuadrilla_id = i.cuadrilla_id and x.usuario_id <> p_usuario and x.estado = 'confirmado'
                                  and x.desde < coalesce(i.hasta, 'infinity') and coalesce(x.hasta, 'infinity') > i.desde), '[]'::jsonb))
             order by i.desde)
      from public.cuadrilla_integrantes i
      join public.cuadrillas c on c.id = i.cuadrilla_id
      where i.empresa_id = p_empresa and i.usuario_id = p_usuario and i.fecha = p_fecha and i.estado = 'confirmado'), '[]'::jsonb),
    'ordenes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'numero', o.numero, 'titulo', o.titulo, 'tipo', o.tipo, 'origen', o.origen,
               'estado', o.estado, 'local', l.nombre, 'de_ticket', o.ticket_id is not null,
               'programada_para', o.programada_para, 'iniciada_en', o.iniciada_en, 'finalizada_en', o.finalizada_en)
             order by coalesce(o.iniciada_en, o.programada_para, o.creado_en))
      from public.ordenes_trabajo o
      join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = p_usuario
      left join public.locales l on l.id = o.local_id
      where o.empresa_id = p_empresa
        and ((o.programada_para at time zone v_tz)::date = p_fecha
          or (o.iniciada_en at time zone v_tz)::date = p_fecha
          or (o.finalizada_en at time zone v_tz)::date = p_fecha
          or exists (select 1 from public.ot_historial h
                     where h.ot_id = o.id and h.creado_por = p_usuario and (h.creado_en at time zone v_tz)::date = p_fecha))),
      '[]'::jsonb),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', v.tipo, 'local_id', v.local_id, 'local', l.nombre,
               'registrada_en', v.registrada_en, 'origen', v.origen)
             order by v.registrada_en, v.recibida_en)
      from public.visitas_local v
      left join public.locales l on l.id = v.local_id
      where v.empresa_id = p_empresa and v.usuario_id = p_usuario and (v.registrada_en at time zone v_tz)::date = p_fecha),
      '[]'::jsonb),
    -- Lo usado ese día: en las OT que cerró (ADR 149) y en las tareas que cargó él (las de un compañero de cuadrilla
    -- cuentan una sola vez, en el informe de quien la cargó; acá se ven en la tarea).
    'materiales', coalesce((
      select jsonb_agg(jsonb_build_object('descripcion', m.descripcion, 'unidad', m.unidad, 'cantidad', m.cantidad,
               'ot_id', m.ot_id, 'ot_numero', m.ot_numero, 'tarea', m.tarea, 'local', m.local, 'hora', m.hora)
             order by m.hora, m.orden)
      from (
        select u.descripcion, u.unidad, u.cantidad, o.id as ot_id, o.numero as ot_numero, null::text as tarea,
               l.nombre as local, c.creado_en as hora, u.orden::integer as orden
        from public.cierres_ot c
        join public.ot_materiales_usados u on u.cierre_id = c.id
        join public.ordenes_trabajo o on o.id = c.ot_id
        left join public.locales l on l.id = o.local_id
        where c.empresa_id = p_empresa and c.tecnico_id = p_usuario and (c.creado_en at time zone v_tz)::date = p_fecha
        union all
        select x.value ->> 'descripcion', x.value ->> 'unidad', (x.value ->> 'cantidad')::numeric, null, null,
               t.descripcion, coalesce(l.nombre, t.lugar), t.creado_en, x.ordinality::integer
        from public.tareas_diarias t
        cross join lateral jsonb_array_elements(t.materiales) with ordinality x
        left join public.locales l on l.id = t.local_id
        where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = p_fecha
      ) m), '[]'::jsonb),
    -- Lo que pidió (o se pidió para él) ese día, con la tarea propia de la que salió (ADR 151).
    'solicitudes', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'numero', s.numero, 'categoria', s.categoria, 'estado', s.estado,
               'motivo', s.motivo, 'urgente', s.urgente, 'creado_en', s.creado_en, 'ot_numero', o.numero,
               'tarea_id', s.tarea_id, 'tarea', td.descripcion,
               'detalle', (select string_agg(concat(replace(rtrim(rtrim(i.cantidad::text, '0'), '.'), '.', ','), ' ', i.unidad, ' ', i.descripcion), ', '
                                             order by i.orden)
                           from public.solicitud_items i where i.solicitud_id = s.id))
             order by s.creado_en)
      from public.solicitudes s
      left join public.ordenes_trabajo o on o.id = s.ot_id
      left join public.tareas_diarias td on td.id = s.tarea_id
      where s.empresa_id = p_empresa
        and (((s.solicitante_id = p_usuario or s.para_usuario_id = p_usuario) and (s.creado_en at time zone v_tz)::date = p_fecha)
          -- La pedida desde una tarea de este día (por ejemplo, cargada al día siguiente) también es de este día,
          -- igual que la de una tarea compartida con la cuadrilla.
          or (td.fecha = p_fecha and (td.usuario_id = p_usuario
              or exists (select 1 from public.tarea_participantes p where p.tarea_id = td.id and p.usuario_id = p_usuario))))), '[]'::jsonb));
end;
$$;
revoke all on function public.informe_diario(uuid, uuid, date) from public, anon;
grant execute on function public.informe_diario(uuid, uuid, date) to authenticated;

create or replace function public.informe_diario_dias(p_empresa uuid, p_usuario uuid, p_desde date, p_hasta date)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
begin
  if not privado.tiene_permiso('informe_diario.ver', p_empresa, null, p_usuario) then
    raise exception 'No tenés permiso para ver este informe.' using errcode = '42501';
  end if;
  if p_hasta < p_desde or p_hasta - p_desde > 92 then
    raise exception 'Elegí hasta 92 días.' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('fecha', d.fecha, 'tareas', d.tareas, 'ordenes', d.ordenes, 'visitas', d.visitas)
           order by d.fecha desc)
    from (
      select g.dia::date as fecha,
        (select count(*) from public.tareas_diarias t
          where t.empresa_id = p_empresa and t.fecha = g.dia::date
            and (t.usuario_id = p_usuario
                 or exists (select 1 from public.tarea_participantes p where p.tarea_id = t.id and p.usuario_id = p_usuario))) as tareas,
        (select count(*) from public.ordenes_trabajo o
          join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = p_usuario
          where o.empresa_id = p_empresa
            and ((o.programada_para at time zone v_tz)::date = g.dia::date
              or (o.iniciada_en at time zone v_tz)::date = g.dia::date
              or (o.finalizada_en at time zone v_tz)::date = g.dia::date
              or exists (select 1 from public.ot_historial h where h.ot_id = o.id and h.creado_por = p_usuario
                         and (h.creado_en at time zone v_tz)::date = g.dia::date))) as ordenes,
        (select count(*) from public.visitas_local v
          where v.empresa_id = p_empresa and v.usuario_id = p_usuario
            and (v.registrada_en at time zone v_tz)::date = g.dia::date) as visitas
      from generate_series(p_desde, p_hasta, interval '1 day') g (dia)
    ) d
    where d.tareas + d.ordenes + d.visitas > 0), '[]'::jsonb);
end;
$$;
revoke all on function public.informe_diario_dias(uuid, uuid, date, date) from public, anon;
grant execute on function public.informe_diario_dias(uuid, uuid, date, date) to authenticated;

-- -------------------------------------------------------------------------------------
-- Permisos de las plantillas (y sus copias). El encargado de local no participa de las cuadrillas.
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, 'cuadrillas.gestionar', v.alcance::public.alcance_permiso
from (values ('Administrador', 'empresa'), ('Coordinador', 'empresa'),
             ('Supervisor regional', 'locales_asignados'), ('Técnico', 'propio')) as v (rol, alcance)
join public.roles r on r.nombre = v.rol and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict (rol_id, permiso_codigo) do nothing;

-- -------------------------------------------------------------------------------------
-- Privilegios
-- -------------------------------------------------------------------------------------
revoke all on function privado.va_en_cuadrilla(uuid, uuid) from public, anon, authenticated;
revoke all on function privado.gestiona_en_cuadrilla(uuid, uuid) from public, anon, authenticated;
revoke all on function privado.ve_cuadrilla(uuid) from public, anon;
grant execute on function privado.ve_cuadrilla(uuid) to authenticated;
revoke all on function privado.participa_tarea(uuid) from public, anon;
grant execute on function privado.participa_tarea(uuid) to authenticated;
revoke all on function privado.ve_tarea_compartida(uuid) from public, anon;
grant execute on function privado.ve_tarea_compartida(uuid) to authenticated;
revoke all on function privado.tarea_en_cuadrilla() from public, anon, authenticated;
revoke all on function privado.compartir_tarea() from public, anon, authenticated;
revoke all on function privado.nombre_persona(uuid) from public, anon, authenticated;
revoke all on function privado.nombres_cuadrilla(uuid, uuid) from public, anon, authenticated;
revoke all on function privado.avisar_cuadrilla(uuid, uuid, uuid[], text, text, text) from public, anon, authenticated;
revoke all on function privado.avisar_gestores_cuadrilla(uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function privado.trabar_cuadrillas(uuid, date) from public, anon, authenticated;
revoke all on function privado.cerrar_integrante(uuid, text) from public, anon, authenticated;
revoke all on function privado.sacar_de_otras_cuadrillas(uuid, uuid, date, uuid) from public, anon, authenticated;
revoke all on function privado.confirmar_integrante(uuid) from public, anon, authenticated;
revoke all on function privado.nueva_cuadrilla(uuid, date, boolean) from public, anon, authenticated;
revoke all on function privado.dia_de_cuadrilla(date) from public, anon, authenticated;
revoke all on function public.armar_cuadrilla(uuid, uuid[], date) from public, anon;
grant execute on function public.armar_cuadrilla(uuid, uuid[], date) to authenticated;
revoke all on function public.sumar_a_cuadrilla(uuid, uuid[]) from public, anon;
grant execute on function public.sumar_a_cuadrilla(uuid, uuid[]) to authenticated;
revoke all on function public.responder_cuadrilla(uuid, boolean) from public, anon;
grant execute on function public.responder_cuadrilla(uuid, boolean) to authenticated;
revoke all on function public.salir_de_cuadrilla(uuid) from public, anon;
grant execute on function public.salir_de_cuadrilla(uuid) to authenticated;
revoke all on function public.terminar_cuadrilla(uuid) from public, anon;
grant execute on function public.terminar_cuadrilla(uuid) to authenticated;
revoke all on function public.salir_de_tarea(uuid) from public, anon;
grant execute on function public.salir_de_tarea(uuid) to authenticated;
revoke all on function privado.integrantes_json(uuid, boolean) from public, anon, authenticated;
revoke all on function public.cuadrillas_del_dia(uuid, date) from public, anon;
grant execute on function public.cuadrillas_del_dia(uuid, date) to authenticated;
revoke all on function public.mi_cuadrilla(uuid) from public, anon;
grant execute on function public.mi_cuadrilla(uuid) to authenticated;
