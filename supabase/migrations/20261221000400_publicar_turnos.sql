-- =====================================================================================
-- ADR 147 – Publicar turnos (pedido del dueño, 21/12).
--
-- "Al momento que el coordinador está armando el cronograma, el técnico no lo ve hasta que el coordinador pone
-- Publicar turnos. Y si hubo algún cambio, cuando lo publica, le avisa al técnico que hubo un cambio en su turno."
--
--   · public.turnos pasa a ser el BORRADOR: lo ven y lo cambian quienes ven los turnos de toda la empresa
--     (coordinador, administrador, gerencia). El despacho y el portal del local siguen usando lo cargado.
--   · public.turnos_publicados: la copia que ve cada técnico (app y panel). Se cambia solo con publicar_turnos(),
--     que copia lo que cambió (altas y bajas, no todo) y avisa a cada técnico con cambios de hoy en adelante, con
--     un solo aviso que resume los días ("Mar 23/12: Tarde 14:00 a 22:00").
--   · public.publicaciones_turnos: cada vez que se publicó, quién y cuántos cambios.
--   · turnos_por_publicar(): cuántos cambios y personas faltan publicar, para el cartel del panel.
--   · turnos_visibles(): lo que ve cada uno en el panel (borrador si ve la empresa; si no, lo publicado).
--   · Al pasar a este sistema, todo lo cargado queda publicado (sin avisos).
-- =====================================================================================

create table public.publicaciones_turnos (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  publicado_en  timestamptz not null default now(),
  publicado_por uuid references public.usuarios (id),
  cambios       integer not null default 0,
  personas      integer not null default 0
);
create index publicaciones_turnos_empresa_idx on public.publicaciones_turnos (empresa_id, publicado_en desc);

create table public.turnos_publicados (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  turno_id        uuid,
  publicacion_id  uuid references public.publicaciones_turnos (id),
  fecha           date not null,
  inicio          timestamptz not null,
  fin             timestamptz not null,
  tipo            public.tipo_turno not null,
  nombre          text not null,
  sigla           text not null default '',
  color           text not null default '#4b5260',
  horario         text,
  ficha_id        uuid,
  area_gestion_id uuid references public.areas_gestion (id),
  nota            text,
  version         integer not null default 1
);
create index turnos_publicados_usuario_idx on public.turnos_publicados (empresa_id, usuario_id, fecha);

create trigger auditar after insert or delete on public.turnos_publicados for each row execute function privado.auditar();
create trigger auditar after insert on public.publicaciones_turnos for each row execute function privado.auditar();

alter table public.turnos_publicados enable row level security;
alter table public.publicaciones_turnos enable row level security;
create policy turnos_publicados_ver on public.turnos_publicados for select to authenticated
  using (privado.tiene_permiso('turnos.ver', empresa_id, null, usuario_id));
create policy publicaciones_turnos_ver on public.publicaciones_turnos for select to authenticated
  using (privado.tiene_permiso('turnos.editar', empresa_id));
revoke all on public.turnos_publicados, public.publicaciones_turnos from anon;
revoke insert, update, delete, truncate on public.turnos_publicados, public.publicaciones_turnos from authenticated;
grant select on public.turnos_publicados, public.publicaciones_turnos to authenticated;

-- El borrador ya no lo ve quien ve solo lo propio (o lo de sus técnicos): ve lo publicado.
drop policy turnos_ver on public.turnos;
create policy turnos_ver on public.turnos for select to authenticated
  using (privado.tiene_permiso('turnos.ver', empresa_id) or privado.tiene_permiso('turnos.editar', empresa_id));

-- El borrador de una empresa con todo lo que se publica (nombre, sigla, color y horario de la ficha).
create or replace function privado.turnos_borrador(p_empresa uuid)
returns table (
  usuario_id uuid, turno_id uuid, fecha date, inicio timestamptz, fin timestamptz, tipo public.tipo_turno,
  nombre text, sigla text, color text, horario text, ficha_id uuid, area_gestion_id uuid, nota text)
language sql stable security definer
set search_path = ''
as $$
  select t.usuario_id, t.id,
         coalesce(t.fecha, (t.inicio at time zone 'America/Argentina/Buenos_Aires')::date),
         t.inicio, t.fin, coalesce(f.tipo, t.tipo),
         coalesce(f.nombre, case t.tipo when 'trabajo' then 'Turno' when 'guardia_activa' then 'Guardia'
           when 'guardia_pasiva' then 'Guardia pasiva' when 'vacaciones' then 'Vacaciones'
           when 'licencia' then 'Licencia' else 'Franco' end),
         coalesce(f.sigla, ''), coalesce(f.color, '#4b5260'),
         case when f.id is not null and f.hora_desde is null then null
              else to_char(t.inicio at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') || ' a '
                || to_char(t.fin at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI') end,
         t.ficha_id, t.area_gestion_id, t.nota
    from public.turnos t
    left join public.fichas_turno f on f.id = t.ficha_id
   where t.empresa_id = p_empresa;
$$;
revoke all on function privado.turnos_borrador(uuid) from public, anon, authenticated;

-- Cómo se describe un día de una persona en el aviso: "Tarde 14:00 a 22:00", "Franco" o "Sin turno".
create or replace function privado.dia_corto_ar(p_dia date)
returns text
language sql immutable
set search_path = ''
as $$
  select (array['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'])[extract(dow from p_dia)::int + 1]
         || ' ' || to_char(p_dia, 'DD/MM');
$$;

-- Cuántos cambios faltan publicar (altas + bajas) y de cuántas personas; cuándo y quién publicó la última vez.
create or replace function public.turnos_por_publicar(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_cambios  integer;
  v_personas integer;
  v_ultima   public.publicaciones_turnos;
begin
  if not privado.tiene_permiso('turnos.editar', p_empresa) then
    raise exception 'No tenés permiso para publicar turnos.' using errcode = '42501';
  end if;
  with b as (
    select usuario_id, fecha, inicio, fin, tipo, nombre, sigla, color, horario, ficha_id, area_gestion_id, nota
      from privado.turnos_borrador(p_empresa)
  ), p as (
    select usuario_id, fecha, inicio, fin, tipo, nombre, sigla, color, horario, ficha_id, area_gestion_id, nota
      from public.turnos_publicados where empresa_id = p_empresa
  ), d as (
    (select * from b except select * from p) union all (select * from p except select * from b)
  )
  select count(*), count(distinct usuario_id) into v_cambios, v_personas from d;
  select * into v_ultima from public.publicaciones_turnos
   where empresa_id = p_empresa order by publicado_en desc limit 1;
  return jsonb_build_object(
    'cambios', v_cambios, 'personas', v_personas,
    'ultima', v_ultima.publicado_en,
    'ultima_por', (select coalesce(nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Sin nombre')
                     from public.usuarios u where u.id = v_ultima.publicado_por));
end;
$$;
revoke all on function public.turnos_por_publicar(uuid) from public, anon;
grant execute on function public.turnos_por_publicar(uuid) to authenticated;

-- Publica el borrador: copia lo que cambió y avisa a cada persona con cambios de hoy en adelante.
create or replace function public.publicar_turnos(p_empresa uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_hoy       date := privado.hoy_ar();
  v_pub       uuid;
  v_cambios   integer := 0;
  v_personas  integer := 0;
  r           record;
  v_lineas    text[];
  v_cuerpo    text;
begin
  if not privado.tiene_permiso('turnos.editar', p_empresa) then
    raise exception 'No tenés permiso para publicar turnos.' using errcode = '42501';
  end if;
  -- Dos personas publicando a la vez: una espera a la otra.
  perform pg_advisory_xact_lock(hashtextextended('publicar_turnos:' || p_empresa::text, 0));

  insert into public.publicaciones_turnos (empresa_id, publicado_por) values (p_empresa, auth.uid())
  returning id into v_pub;

  -- Cómo quedaba cada día (de hoy en adelante) antes y cómo queda ahora, por persona.
  drop table if exists pg_temp.pub_antes;
  drop table if exists pg_temp.pub_despues;
  create temp table pub_antes on commit drop as
    select usuario_id, fecha,
           string_agg(nombre || coalesce(' ' || horario, '') || coalesce(' (' || nota || ')', ''), ' + ' order by inicio) as texto
      from public.turnos_publicados where empresa_id = p_empresa and fecha >= v_hoy
     group by usuario_id, fecha;
  create temp table pub_despues on commit drop as
    select usuario_id, fecha,
           string_agg(nombre || coalesce(' ' || horario, '') || coalesce(' (' || nota || ')', ''), ' + ' order by inicio) as texto
      from privado.turnos_borrador(p_empresa) where fecha >= v_hoy
     group by usuario_id, fecha;

  -- Bajas: lo publicado que ya no está igual en el borrador.
  with b as (select * from privado.turnos_borrador(p_empresa)),
  borrar as (
    delete from public.turnos_publicados p
     where p.empresa_id = p_empresa
       and not exists (select 1 from b
                        where (b.usuario_id, b.fecha, b.inicio, b.fin, b.tipo, b.nombre, b.sigla, b.color, b.horario,
                               b.ficha_id, b.area_gestion_id, b.nota)
                              is not distinct from
                              (p.usuario_id, p.fecha, p.inicio, p.fin, p.tipo, p.nombre, p.sigla, p.color, p.horario,
                               p.ficha_id, p.area_gestion_id, p.nota))
    returning 1)
  select count(*) into v_cambios from borrar;

  -- Altas: lo del borrador que no está publicado igual.
  with b as (select * from privado.turnos_borrador(p_empresa)),
  nuevos as (
    insert into public.turnos_publicados (empresa_id, usuario_id, turno_id, publicacion_id, fecha, inicio, fin, tipo,
      nombre, sigla, color, horario, ficha_id, area_gestion_id, nota)
    select p_empresa, b.usuario_id, b.turno_id, v_pub, b.fecha, b.inicio, b.fin, b.tipo, b.nombre, b.sigla, b.color,
           b.horario, b.ficha_id, b.area_gestion_id, b.nota
      from b
     where not exists (select 1 from public.turnos_publicados p
                        where p.empresa_id = p_empresa
                          and (b.usuario_id, b.fecha, b.inicio, b.fin, b.tipo, b.nombre, b.sigla, b.color, b.horario,
                               b.ficha_id, b.area_gestion_id, b.nota)
                              is not distinct from
                              (p.usuario_id, p.fecha, p.inicio, p.fin, p.tipo, p.nombre, p.sigla, p.color, p.horario,
                               p.ficha_id, p.area_gestion_id, p.nota))
    returning 1)
  select v_cambios + count(*) into v_cambios from nuevos;

  -- Un aviso por persona con días cambiados (lo que se ve: nombre, horario o nota; no el color de la ficha).
  for r in
    select coalesce(a.usuario_id, d.usuario_id) as usuario_id,
           array_agg(privado.dia_corto_ar(coalesce(a.fecha, d.fecha)) || ': ' || coalesce(d.texto, 'Sin turno')
                     order by coalesce(a.fecha, d.fecha)) as dias,
           bool_or(a.usuario_id is not null) as tenia
      from pg_temp.pub_antes a
      full join pg_temp.pub_despues d on d.usuario_id = a.usuario_id and d.fecha = a.fecha
     where a.texto is distinct from d.texto
     group by coalesce(a.usuario_id, d.usuario_id)
  loop
    v_personas := v_personas + 1;
    continue when r.usuario_id = auth.uid();
    v_lineas := r.dias[1:3];
    v_cuerpo := array_to_string(v_lineas, '; ')
      || case when cardinality(r.dias) > 3 then format(' y %s días más.', cardinality(r.dias) - 3) else '.' end;
    perform privado.notificar(p_empresa, r.usuario_id, 'turnos.publicados',
      case when (select count(*) from pg_temp.pub_antes x where x.usuario_id = r.usuario_id) = 0
           then 'Ya están tus turnos' else 'Cambiaron tus turnos' end,
      v_cuerpo, '/admin/turnos', 'publicaciones_turnos', v_pub);
  end loop;

  update public.publicaciones_turnos set cambios = v_cambios, personas = v_personas where id = v_pub;
  return jsonb_build_object('id', v_pub, 'cambios', v_cambios, 'personas', v_personas);
end;
$$;
revoke all on function public.publicar_turnos(uuid) from public, anon;
grant execute on function public.publicar_turnos(uuid) to authenticated;

-- Lo que ve cada uno en el panel: quien ve toda la empresa, el borrador; el resto, lo publicado que le toca.
create or replace function public.turnos_visibles(p_empresa uuid, p_desde timestamptz, p_hasta timestamptz,
  p_usuario uuid default null)
returns table (
  id uuid, usuario_id uuid, tipo public.tipo_turno, inicio timestamptz, fin timestamptz, area_gestion_id uuid,
  area_nombre text, nota text, version integer, ficha_id uuid, fecha date, publicado boolean)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if privado.tiene_permiso('turnos.ver', p_empresa) or privado.tiene_permiso('turnos.editar', p_empresa) then
    return query
      select t.id, t.usuario_id, t.tipo, t.inicio, t.fin, t.area_gestion_id, a.nombre, t.nota, t.version,
             t.ficha_id, t.fecha, false
        from public.turnos t
        left join public.areas_gestion a on a.id = t.area_gestion_id
       where t.empresa_id = p_empresa and t.inicio < p_hasta and t.fin > p_desde
         and (p_usuario is null or t.usuario_id = p_usuario)
       order by t.inicio;
  else
    return query
      select p.id, p.usuario_id, p.tipo, p.inicio, p.fin, p.area_gestion_id, a.nombre, p.nota, p.version,
             p.ficha_id, p.fecha, true
        from public.turnos_publicados p
        left join public.areas_gestion a on a.id = p.area_gestion_id
       where p.empresa_id = p_empresa and p.inicio < p_hasta and p.fin > p_desde
         and (p_usuario is null or p.usuario_id = p_usuario)
         and privado.tiene_permiso('turnos.ver', p_empresa, null, p.usuario_id)
       order by p.inicio;
  end if;
end;
$$;
revoke all on function public.turnos_visibles(uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.turnos_visibles(uuid, timestamptz, timestamptz, uuid) to authenticated;

-- La app: mis turnos salen de lo publicado (resumen_app los toma de acá para el turno de hoy).
create or replace function public.mis_turnos(p_empresa uuid, p_desde date, p_hasta date)
returns table (
  fecha date,
  inicio timestamptz,
  fin timestamptz,
  nombre text,
  sigla text,
  color text,
  tipo text,
  nota text
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not privado.es_miembro(p_empresa) then
    raise exception 'Sin acceso a la empresa' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 then
    raise exception 'Elegí un período de hasta 62 días' using errcode = '22023';
  end if;
  return query
    select p.fecha, p.inicio, p.fin, p.nombre, p.sigla, p.color, p.tipo::text, p.nota
      from public.turnos_publicados p
     where p.empresa_id = p_empresa
       and p.usuario_id = auth.uid()
       and p.fecha between p_desde and p_hasta
     order by 1, p.inicio;
end;
$$;

-- Al pasar a este sistema, lo cargado queda publicado tal cual (nadie recibe avisos).
insert into public.publicaciones_turnos (id, empresa_id, publicado_en, cambios, personas)
select gen_random_uuid(), e.id, now(), 0, 0
  from public.empresas e
 where exists (select 1 from public.turnos t where t.empresa_id = e.id);
insert into public.turnos_publicados (empresa_id, usuario_id, turno_id, publicacion_id, fecha, inicio, fin, tipo,
  nombre, sigla, color, horario, ficha_id, area_gestion_id, nota)
select e.id, b.usuario_id, b.turno_id,
       (select pt.id from public.publicaciones_turnos pt where pt.empresa_id = e.id limit 1),
       b.fecha, b.inicio, b.fin, b.tipo, b.nombre, b.sigla, b.color, b.horario, b.ficha_id, b.area_gestion_id, b.nota
  from public.empresas e
  cross join lateral privado.turnos_borrador(e.id) b;
