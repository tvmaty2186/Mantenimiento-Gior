-- =====================================================================================
-- ADR 144 – Informe diario del técnico (pedido del dueño, 21/12).
--
-- "En la app falta un botón Informe diario donde figuren las OT asignadas, pero el técnico debe poder agregar
-- tareas que no necesariamente son OT… en dónde la hizo y qué hizo. El administrador, dentro de cada técnico,
-- puede ver cada día y entrar al informe diario."
--
--   · public.tareas_diarias: lo que el técnico hizo por su cuenta (dónde: un local o un lugar escrito; qué hizo).
--     La carga y corrige él mismo, el día y el anterior (por si termina después de medianoche).
--   · public.informe_diario(): el día de un técnico: sus OT del día (programadas, empezadas, terminadas o con
--     algún movimiento suyo), sus tareas y sus llegadas/salidas de locales.
--   · public.informe_diario_dias(): días con algo, para elegir en el panel.
-- Permisos: informe_diario.cargar (propio) e informe_diario.ver (empresa; locales asignados = técnicos a cargo;
-- propio = el suyo).
-- =====================================================================================

create table public.tareas_diarias (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null default auth.uid() references public.usuarios (id),
  fecha           date not null,
  local_id        uuid references public.locales (id),
  lugar           text check (lugar is null or char_length(btrim(lugar)) between 1 and 200),
  descripcion     text not null check (char_length(btrim(descripcion)) between 1 and 2000),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid default auth.uid(),
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid default auth.uid(),
  constraint tareas_diarias_donde check (local_id is not null or lugar is not null)
);
create index tareas_diarias_dia_idx on public.tareas_diarias (empresa_id, usuario_id, fecha);

create trigger antes_de_guardar before insert or update on public.tareas_diarias
  for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.tareas_diarias
  for each row execute function privado.auditar();

-- El local tiene que ser de la misma empresa; el técnico y el día no cambian.
create or replace function privado.validar_tarea_diaria()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.local_id is not null
     and not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no es de la empresa.' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and (new.usuario_id <> old.usuario_id or new.empresa_id <> old.empresa_id) then
    raise exception 'La tarea no se puede pasar a otra persona.' using errcode = '22023';
  end if;
  new.lugar := nullif(btrim(new.lugar), '');
  new.descripcion := btrim(new.descripcion);
  return new;
end;
$$;
create trigger validar before insert or update on public.tareas_diarias
  for each row execute function privado.validar_tarea_diaria();

alter table public.tareas_diarias enable row level security;

-- Ve las tareas quien ve informes (empresa, técnicos a cargo o las propias).
create policy tareas_diarias_ver on public.tareas_diarias for select to authenticated
  using (privado.tiene_permiso('informe_diario.ver', empresa_id, null, usuario_id));
-- Cada técnico carga y corrige las suyas, de hoy o de ayer.
create policy tareas_diarias_crear on public.tareas_diarias for insert to authenticated
  with check (usuario_id = (select auth.uid())
              and privado.tiene_permiso('informe_diario.cargar', empresa_id, null, usuario_id)
              and fecha between privado.hoy_ar() - 1 and privado.hoy_ar());
create policy tareas_diarias_editar on public.tareas_diarias for update to authenticated
  using (usuario_id = (select auth.uid())
         and privado.tiene_permiso('informe_diario.cargar', empresa_id, null, usuario_id)
         and fecha >= privado.hoy_ar() - 1)
  with check (fecha between privado.hoy_ar() - 1 and privado.hoy_ar());
create policy tareas_diarias_borrar on public.tareas_diarias for delete to authenticated
  using (usuario_id = (select auth.uid())
         and privado.tiene_permiso('informe_diario.cargar', empresa_id, null, usuario_id)
         and fecha >= privado.hoy_ar() - 1);

revoke all on public.tareas_diarias from anon;
revoke truncate on public.tareas_diarias from authenticated;
grant select, insert, update, delete on public.tareas_diarias to authenticated;

-- -------------------------------------------------------------------------------------
-- El informe de un día
-- -------------------------------------------------------------------------------------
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
               'descripcion', t.descripcion, 'version', t.version, 'creado_en', t.creado_en) order by t.creado_en)
      from public.tareas_diarias t
      left join public.locales l on l.id = t.local_id
      where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = p_fecha), '[]'::jsonb),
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
      select jsonb_agg(jsonb_build_object('tipo', v.tipo, 'local', l.nombre, 'registrada_en', v.registrada_en)
             order by v.registrada_en)
      from public.visitas_local v
      left join public.locales l on l.id = v.local_id
      where v.empresa_id = p_empresa and v.usuario_id = p_usuario and (v.registrada_en at time zone v_tz)::date = p_fecha),
      '[]'::jsonb));
end;
$$;
revoke all on function public.informe_diario(uuid, uuid, date) from public, anon;
grant execute on function public.informe_diario(uuid, uuid, date) to authenticated;

-- Días con algo (tareas, OT o visitas) entre dos fechas (hasta 92 días), del más nuevo al más viejo.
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
          where t.empresa_id = p_empresa and t.usuario_id = p_usuario and t.fecha = g.dia::date) as tareas,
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
-- Permisos de las plantillas (y de las copias en cada empresa). Administrador y Coordinador también tienen
-- "cargar" (lo propio): si el Técnico tuviera un permiso que ellos no, dejarían de ser de nivel mayor (ADR 125).
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values
  ('Técnico',             'informe_diario.cargar', 'propio'),
  ('Técnico',             'informe_diario.ver',    'propio'),
  ('Administrador',       'informe_diario.ver',    'empresa'),
  ('Administrador',       'informe_diario.cargar', 'propio'),
  ('Coordinador',         'informe_diario.ver',    'empresa'),
  ('Coordinador',         'informe_diario.cargar', 'propio'),
  ('Administrativo',      'informe_diario.ver',    'empresa'),
  ('Solo lectura',        'informe_diario.ver',    'empresa'),
  ('Supervisor regional', 'informe_diario.ver',    'locales_asignados')
) as v (rol, permiso, alcance)
join public.roles r on r.nombre = v.rol and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict (rol_id, permiso_codigo) do nothing;
