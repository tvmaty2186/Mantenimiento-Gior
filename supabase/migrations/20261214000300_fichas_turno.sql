-- =====================================================================================
-- Planilla de turnos del mes con fichas de color (ADR 092).
-- · fichas_turno: cada empresa arma sus fichas ("M 08 a 17", "N 17 a 01", Franco, Vacaciones...). Cada ficha
--   tiene sigla, color, tipo (trabajo, guardia, franco, vacaciones o licencia) y horario; sin horario = todo el día.
-- · turnos.fecha / turnos.ficha_id: un turno cargado desde la planilla es "la celda" de ese técnico ese día
--   (una sola por día). Un turno de noche (17 a 01) puede terminar dentro del día siguiente aunque ese día
--   tenga otra ficha (por ejemplo, Franco): son celdas distintas.
-- · asignar_ficha_turno(): pone, cambia o borra la ficha de una celda.
-- =====================================================================================

create table public.fichas_turno (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 1 and 40),
  sigla           text not null check (length(trim(sigla)) between 1 and 5),
  color           text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  tipo            public.tipo_turno not null,
  hora_desde      time,
  hora_hasta      time,
  orden           integer not null default 0,
  activo          boolean not null default true,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  check ((hora_desde is null) = (hora_hasta is null)),
  check (hora_desde is null or hora_desde <> hora_hasta),
  unique (empresa_id, nombre)
);
create index fichas_turno_empresa_idx on public.fichas_turno (empresa_id, orden);

alter table public.turnos
  add column ficha_id uuid references public.fichas_turno (id),
  add column fecha    date,
  add constraint turnos_ficha_con_fecha check ((ficha_id is null) or (fecha is not null));
-- Una sola ficha por técnico y día.
create unique index turnos_celda_idx on public.turnos (empresa_id, usuario_id, fecha) where fecha is not null;

-- Mismas reglas que antes, más: la ficha es de la empresa, y dos celdas de días distintos pueden pisarse
-- (el turno de noche que termina en la madrugada del día siguiente).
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
  if new.ficha_id is not null and not exists (
       select 1 from public.fichas_turno f where f.id = new.ficha_id and f.empresa_id = new.empresa_id) then
    raise exception 'La ficha no es de la empresa.' using errcode = '23514', hint = 'ficha_otra_empresa';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('turnos:' || new.usuario_id::text, 0));
  if exists (
    select 1 from public.turnos t
    where t.usuario_id = new.usuario_id and t.empresa_id = new.empresa_id and t.id <> new.id
      and tstzrange(t.inicio, t.fin) && tstzrange(new.inicio, new.fin)
      and not (t.fecha is not null and new.fecha is not null and t.fecha <> new.fecha)
      and not ((t.tipo = 'franco' and new.tipo = 'guardia_pasiva')
            or (t.tipo = 'guardia_pasiva' and new.tipo = 'franco'))) then
    raise exception 'Ese horario se pisa con otro turno de la misma persona.'
      using errcode = '23514', hint = 'turno_superpuesto';
  end if;
  return new;
end;
$$;

-- Pone (o cambia) la ficha de un técnico en un día; con p_ficha nulo, deja la celda vacía.
-- La hora es la de Argentina; si "hasta" es menor o igual que "desde", termina al día siguiente.
create or replace function public.asignar_ficha_turno(p_empresa uuid, p_usuario uuid, p_fecha date, p_ficha uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ficha public.fichas_turno;
  v_inicio timestamptz;
  v_fin timestamptz;
  v_id uuid;
  zona constant text := 'America/Argentina/Buenos_Aires';
begin
  if not privado.tiene_permiso('turnos.editar', p_empresa) then
    raise exception 'No tenés permiso para cargar turnos.' using errcode = '42501';
  end if;
  delete from public.turnos where empresa_id = p_empresa and usuario_id = p_usuario and fecha = p_fecha;
  if p_ficha is null then
    return null;
  end if;
  select * into v_ficha from public.fichas_turno where id = p_ficha and empresa_id = p_empresa and activo;
  if not found then
    raise exception 'Esa ficha no existe o está dada de baja.' using errcode = '22023';
  end if;
  if v_ficha.hora_desde is null then
    v_inicio := (p_fecha::timestamp) at time zone zona;
    v_fin := ((p_fecha + 1)::timestamp) at time zone zona;
  else
    v_inicio := (p_fecha + v_ficha.hora_desde) at time zone zona;
    v_fin := ((p_fecha + case when v_ficha.hora_hasta <= v_ficha.hora_desde then 1 else 0 end) + v_ficha.hora_hasta) at time zone zona;
  end if;
  insert into public.turnos (empresa_id, usuario_id, tipo, inicio, fin, ficha_id, fecha)
  values (p_empresa, p_usuario, v_ficha.tipo, v_inicio, v_fin, v_ficha.id, p_fecha)
  returning id into v_id;
  return v_id;
end;
$$;

-- Fichas con las que arranca cada empresa (se pueden cambiar, agregar o dar de baja).
create or replace function privado.fichas_turno_iniciales(p_empresa uuid)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.fichas_turno (empresa_id, nombre, sigla, color, tipo, hora_desde, hora_hasta, orden)
  values
    (p_empresa, 'Mañana 08 a 17',  'M',  '#1d4ed8', 'trabajo',    '08:00', '17:00', 1),
    (p_empresa, 'Noche 17 a 01',   'N',  '#6d28d9', 'trabajo',    '17:00', '01:00', 2),
    (p_empresa, 'Franco',          'F',  '#15803d', 'franco',     null,    null,    3),
    (p_empresa, 'Cumpleaños',      'C',  '#be185d', 'licencia',   null,    null,    4),
    (p_empresa, 'Enfermedad',      'E',  '#b91c1c', 'licencia',   null,    null,    5),
    (p_empresa, 'Falta con aviso', 'FA', '#b45309', 'licencia',   null,    null,    6),
    (p_empresa, 'Falta sin aviso', 'FS', '#7f1d1d', 'licencia',   null,    null,    7),
    (p_empresa, 'Vacaciones',      'V',  '#0e7490', 'vacaciones', null,    null,    8)
  on conflict (empresa_id, nombre) do nothing;
$$;

create or replace function privado.empresa_nueva_fichas()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.fichas_turno_iniciales(new.id);
  return new;
end;
$$;

select privado.fichas_turno_iniciales(e.id) from public.empresas e;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------
create trigger fichas_turno_iniciales after insert on public.empresas for each row execute function privado.empresa_nueva_fichas();
create trigger antes_de_guardar before insert or update on public.fichas_turno for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.fichas_turno for each row execute function privado.auditar();

-- -------------------------------------------------------------------------------------
-- Seguridad por filas
-- -------------------------------------------------------------------------------------
alter table public.fichas_turno enable row level security;

create policy fichas_turno_ver on public.fichas_turno for select to authenticated
  using (privado.tiene_permiso('turnos.ver', empresa_id));
create policy fichas_turno_crear on public.fichas_turno for insert to authenticated
  with check (privado.tiene_permiso('turnos.editar', empresa_id));
create policy fichas_turno_editar on public.fichas_turno for update to authenticated
  using (privado.tiene_permiso('turnos.editar', empresa_id))
  with check (privado.tiene_permiso('turnos.editar', empresa_id));

-- Las fichas no se borran (las usan turnos ya cargados): se dan de baja con activo = no.
revoke all on public.fichas_turno from anon;
revoke insert, update, delete, truncate on public.fichas_turno from authenticated;
grant insert (empresa_id, nombre, sigla, color, tipo, hora_desde, hora_hasta, orden, activo) on public.fichas_turno to authenticated;
grant update (nombre, sigla, color, tipo, hora_desde, hora_hasta, orden, activo, version) on public.fichas_turno to authenticated;
grant insert (ficha_id, fecha) on public.turnos to authenticated;
grant update (ficha_id, fecha) on public.turnos to authenticated;

revoke all on function public.asignar_ficha_turno(uuid, uuid, date, uuid) from public, anon;
grant execute on function public.asignar_ficha_turno(uuid, uuid, date, uuid) to authenticated;
revoke all on function privado.fichas_turno_iniciales(uuid) from public, anon, authenticated;
revoke all on function privado.empresa_nueva_fichas() from public, anon, authenticated;
