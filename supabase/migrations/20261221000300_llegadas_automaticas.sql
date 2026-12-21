-- =====================================================================================
-- ADR 145 – Llegadas y salidas automáticas por GPS (pedido del dueño, 21/12).
--
-- "Si ya tenemos la ubicación en tiempo real, que el sistema se dé cuenta solo cuando ingresó y que le notifique a
-- los coordinadores y administrador cuando un técnico llega al local… y cuando se fue. Y que quede en el informe
-- diario: el recorrido."
--
--   · Cada posición que guarda el seguimiento (ubicaciones_tecnico) pasa por privado.procesar_presencia().
--     La app no manda nada mientras el técnico está quieto (ADR 056): el silencio quiere decir "sigue ahí".
--   · Llegada: queda a menos de config_seguimiento.distancia_m (100 m) de un local y no se aleja en 2 minutos
--     (una posición nueva todavía cerca, o 3 minutos sin moverse: lo confirma la tarea gior-presencia).
--   · Salida: se aleja más de distancia_m + 100 m del local y no vuelve en 2 minutos (ídem).
--   · Sin ubicación: con una llegada abierta y 45 minutos sin ninguna posición (quieto, la app igual manda una cada
--     30 minutos), se cierra con la hora de la última vez que estuvo ahí y se avisa.
--   · Las marcas van a visitas_local (origen 'gps' o 'sin_ubicacion'; las viejas, 'manual') y avisan con los tipos
--     tecnico.llego, tecnico.se_fue y tecnico.sin_ubicacion a quien consulta la ubicación de los técnicos.
--   · El informe diario las devuelve con su origen (el panel y la app arman el Recorrido).
-- =====================================================================================

alter table public.visitas_local
  add column origen text not null default 'manual' check (origen in ('manual', 'gps', 'sin_ubicacion'));

-- Las llegadas que quedaron abiertas a mano (ADR 094) se cierran ahora, sin hora de salida conocida: si no, la
-- primera posición lejos avisaría "se fue" después de días.
insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, precision_m, distancia_local_m,
  registrada_en, origen)
select v.empresa_id, v.local_id, v.usuario_id, 'salida', v.lat, v.lng, v.precision_m, v.distancia_local_m,
  v.registrada_en + interval '1 second', 'sin_ubicacion'
from (select distinct on (empresa_id, usuario_id) * from public.visitas_local
       order by empresa_id, usuario_id, registrada_en desc, recibida_en desc) v
where v.tipo = 'llegada';

-- Estado de cada técnico: lo que todavía no se confirmó (posible llegada o salida) y la última posición vista.
create table privado.presencia_tecnicos (
  empresa_id          uuid not null references public.empresas (id),
  usuario_id          uuid not null references public.usuarios (id),
  candidato_tipo      text check (candidato_tipo in ('llegada', 'salida')),
  candidato_local_id  uuid references public.locales (id),
  candidato_desde     timestamptz,
  candidato_lat       numeric(9, 6),
  candidato_lng       numeric(9, 6),
  candidato_precision numeric(7, 1),
  candidato_dist_m    integer,
  ultima_pos_en       timestamptz,
  ultima_dentro_en    timestamptz,
  primary key (empresa_id, usuario_id)
);
alter table privado.presencia_tecnicos enable row level security;
revoke all on privado.presencia_tecnicos from public, anon, authenticated;

-- Aviso de una marca automática a quien consulta la ubicación de los técnicos (Administrador y Coordinador).
create or replace function privado.avisar_visita(p_visita public.visitas_local)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tz      constant text := 'America/Argentina/Buenos_Aires';
  v_tecnico text;
  v_local   text;
  v_hora    text := to_char(p_visita.registrada_en at time zone v_tz, 'HH24:MI');
  v_enlace  text := format('/admin/tecnicos/%s/informe?dia=%s', p_visita.usuario_id,
                           to_char(p_visita.registrada_en at time zone v_tz, 'YYYY-MM-DD'));
  v_desde   timestamptz;
  v_min     integer;
  v_tiempo  text;
begin
  -- Lo que llega muy tarde (sin señal mucho rato) queda en el informe, pero ya no se avisa.
  if p_visita.registrada_en < now() - interval '60 minutes' then
    return;
  end if;
  select coalesce(nullif(btrim(concat_ws(' ', u.nombre, u.apellido)), ''), 'Un técnico') into v_tecnico
    from public.usuarios u where u.id = p_visita.usuario_id;
  select l.nombre into v_local from public.locales l where l.id = p_visita.local_id;

  if p_visita.tipo = 'llegada' then
    perform privado.avisar_con_permiso('tecnicos.consultar_ubicacion', p_visita.empresa_id, p_visita.local_id,
      'tecnico.llego', format('%s llegó a %s', v_tecnico, v_local), format('Llegó a las %s.', v_hora),
      v_enlace, 'visitas_local', p_visita.id);
    return;
  end if;

  select v.registrada_en into v_desde from public.visitas_local v
   where v.empresa_id = p_visita.empresa_id and v.usuario_id = p_visita.usuario_id and v.tipo = 'llegada'
     and v.local_id = p_visita.local_id and v.registrada_en <= p_visita.registrada_en
   order by v.registrada_en desc limit 1;
  if v_desde is not null then
    v_min := greatest(0, floor(extract(epoch from p_visita.registrada_en - v_desde) / 60))::integer;
    v_tiempo := case when v_min < 60 then format('%s min', v_min)
                     else format('%s h %s min', v_min / 60, v_min % 60) end;
  end if;

  if p_visita.origen = 'sin_ubicacion' then
    perform privado.avisar_con_permiso('tecnicos.consultar_ubicacion', p_visita.empresa_id, p_visita.local_id,
      'tecnico.sin_ubicacion', format('%s dejó de mandar su ubicación', v_tecnico),
      format('La última vez estaba en %s, a las %s. Puede tener el celular apagado o sin batería.', v_local, v_hora),
      v_enlace, 'visitas_local', p_visita.id);
  else
    perform privado.avisar_con_permiso('tecnicos.consultar_ubicacion', p_visita.empresa_id, p_visita.local_id,
      'tecnico.se_fue', format('%s se fue de %s', v_tecnico, v_local),
      case when v_tiempo is null then format('Se fue a las %s.', v_hora)
           else format('Se fue a las %s, después de %s.', v_hora, v_tiempo) end,
      v_enlace, 'visitas_local', p_visita.id);
  end if;
end;
$$;
revoke all on function privado.avisar_visita(public.visitas_local) from public, anon, authenticated;

-- Confirma lo que estaba pendiente (llegada o salida) con la hora y la posición de cuando empezó.
create or replace function privado.confirmar_presencia(p_empresa uuid, p_usuario uuid, p_origen text default 'gps')
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  st      privado.presencia_tecnicos;
  v_vis   public.visitas_local;
begin
  select * into st from privado.presencia_tecnicos where empresa_id = p_empresa and usuario_id = p_usuario;
  if st.candidato_tipo is null then
    return;
  end if;
  insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, precision_m, distancia_local_m,
    registrada_en, origen)
  values (p_empresa, st.candidato_local_id, p_usuario, st.candidato_tipo, st.candidato_lat, st.candidato_lng,
    st.candidato_precision, st.candidato_dist_m, st.candidato_desde, p_origen)
  returning * into v_vis;
  update privado.presencia_tecnicos
     set candidato_tipo = null, candidato_local_id = null, candidato_desde = null, candidato_lat = null,
         candidato_lng = null, candidato_precision = null, candidato_dist_m = null,
         ultima_dentro_en = case when v_vis.tipo = 'llegada' then v_vis.registrada_en else ultima_dentro_en end
   where empresa_id = p_empresa and usuario_id = p_usuario;
  perform privado.avisar_visita(v_vis);
end;
$$;
revoke all on function privado.confirmar_presencia(uuid, uuid, text) from public, anon, authenticated;

-- Una posición nueva del técnico: ¿llegó a un local, sigue ahí o se fue?
create or replace function privado.procesar_presencia(
  p_empresa uuid, p_usuario uuid, p_lat numeric, p_lng numeric, p_precision numeric, p_momento timestamptz)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  st         privado.presencia_tecnicos;
  v_radio    integer;
  v_tol      numeric := least(coalesce(p_precision, 0), 50);
  v_abierta  public.visitas_local;
  v_cerca_id uuid;
  v_cerca_d  numeric;
  v_dist_a   numeric;
begin
  insert into privado.presencia_tecnicos (empresa_id, usuario_id) values (p_empresa, p_usuario)
  on conflict do nothing;
  select * into st from privado.presencia_tecnicos
   where empresa_id = p_empresa and usuario_id = p_usuario for update;
  -- Lo que llega tarde (sin señal) y es más viejo que lo ya visto no cambia nada.
  if st.ultima_pos_en is not null and p_momento <= st.ultima_pos_en then
    return;
  end if;
  update privado.presencia_tecnicos set ultima_pos_en = p_momento
   where empresa_id = p_empresa and usuario_id = p_usuario;

  v_radio := coalesce((select c.distancia_m from public.config_seguimiento c where c.empresa_id = p_empresa), 100);

  select * into v_abierta from public.visitas_local v
   where v.empresa_id = p_empresa and v.usuario_id = p_usuario
   order by v.registrada_en desc, v.recibida_en desc limit 1;

  if v_abierta.id is not null and v_abierta.tipo = 'llegada' then
    select privado.distancia_m(p_lat, p_lng, l.lat, l.lng) into v_dist_a
      from public.locales l where l.id = v_abierta.local_id and l.lat is not null;
    if v_dist_a is null or v_dist_a - v_tol <= v_radio + 100 then
      -- Sigue en el local.
      update privado.presencia_tecnicos
         set ultima_dentro_en = p_momento, candidato_tipo = null, candidato_local_id = null, candidato_desde = null
       where empresa_id = p_empresa and usuario_id = p_usuario;
      return;
    end if;
    if st.candidato_tipo = 'salida' and st.candidato_local_id = v_abierta.local_id then
      if p_momento - st.candidato_desde < interval '2 minutes' then
        return;
      end if;
      perform privado.confirmar_presencia(p_empresa, p_usuario);
      -- Ya se fue: sigue abajo por si llegó a otro local.
    else
      update privado.presencia_tecnicos
         set candidato_tipo = 'salida', candidato_local_id = v_abierta.local_id, candidato_desde = p_momento,
             candidato_lat = round(p_lat, 6), candidato_lng = round(p_lng, 6), candidato_precision = round(p_precision, 1),
             candidato_dist_m = round(v_dist_a)
       where empresa_id = p_empresa and usuario_id = p_usuario;
      return;
    end if;
  end if;

  -- Sin visita abierta: ¿está en un local?
  select l.id, privado.distancia_m(p_lat, p_lng, l.lat, l.lng) into v_cerca_id, v_cerca_d
    from public.locales l
   where l.empresa_id = p_empresa and l.activo and l.lat is not null and l.lng is not null
   order by privado.distancia_m(p_lat, p_lng, l.lat, l.lng) limit 1;
  if v_cerca_id is null or v_cerca_d - v_tol > v_radio then
    update privado.presencia_tecnicos
       set candidato_tipo = null, candidato_local_id = null, candidato_desde = null
     where empresa_id = p_empresa and usuario_id = p_usuario;
    return;
  end if;
  select * into st from privado.presencia_tecnicos where empresa_id = p_empresa and usuario_id = p_usuario;
  if st.candidato_tipo = 'llegada' and st.candidato_local_id = v_cerca_id then
    if p_momento - st.candidato_desde >= interval '2 minutes' then
      perform privado.confirmar_presencia(p_empresa, p_usuario);
    end if;
    return;
  end if;
  update privado.presencia_tecnicos
     set candidato_tipo = 'llegada', candidato_local_id = v_cerca_id, candidato_desde = p_momento,
         candidato_lat = round(p_lat, 6), candidato_lng = round(p_lng, 6), candidato_precision = round(p_precision, 1),
         candidato_dist_m = round(v_cerca_d)
   where empresa_id = p_empresa and usuario_id = p_usuario;
end;
$$;
revoke all on function privado.procesar_presencia(uuid, uuid, numeric, numeric, numeric, timestamptz) from public, anon, authenticated;

create or replace function privado.presencia_al_guardar_ubicacion()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Las simuladas y las muy imprecisas no sirven para saber dónde está.
  if new.simulada or new.precision_m is null or new.precision_m > 150 then
    return null;
  end if;
  perform privado.procesar_presencia(new.empresa_id, new.usuario_id, new.lat, new.lng, new.precision_m, new.registrada_en);
  return null;
end;
$$;
revoke all on function privado.presencia_al_guardar_ubicacion() from public, anon, authenticated;
create trigger presencia after insert on public.ubicaciones_tecnico
  for each row execute function privado.presencia_al_guardar_ubicacion();

-- Cada minuto: confirma lo pendiente sin novedades (quieto = la app no manda) y cierra las visitas sin ubicación.
create or replace function privado.revisar_presencias(p_ahora timestamptz default now())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r       record;
  v_vis   public.visitas_local;
  v_total integer := 0;
begin
  for r in
    select p.empresa_id, p.usuario_id from privado.presencia_tecnicos p
     where p.candidato_tipo is not null and p.candidato_desde <= p_ahora - interval '3 minutes'
     for update
  loop
    perform privado.confirmar_presencia(r.empresa_id, r.usuario_id);
    v_total := v_total + 1;
  end loop;

  for r in
    select p.empresa_id, p.usuario_id, coalesce(p.ultima_dentro_en, p.ultima_pos_en) as visto
      from privado.presencia_tecnicos p
     where p.ultima_pos_en < p_ahora - interval '45 minutes'
     for update
  loop
    select * into v_vis from public.visitas_local v
     where v.empresa_id = r.empresa_id and v.usuario_id = r.usuario_id
     order by v.registrada_en desc, v.recibida_en desc limit 1;
    if v_vis.id is null or v_vis.tipo <> 'llegada' then
      continue;
    end if;
    insert into public.visitas_local (empresa_id, local_id, usuario_id, tipo, lat, lng, precision_m, distancia_local_m,
      registrada_en, origen)
    values (r.empresa_id, v_vis.local_id, r.usuario_id, 'salida', v_vis.lat, v_vis.lng, v_vis.precision_m,
      v_vis.distancia_local_m, greatest(r.visto, v_vis.registrada_en + interval '1 second'), 'sin_ubicacion')
    returning * into v_vis;
    update privado.presencia_tecnicos
       set candidato_tipo = null, candidato_local_id = null, candidato_desde = null
     where empresa_id = r.empresa_id and usuario_id = r.usuario_id;
    -- Fuera del horario de seguimiento la app deja de mandar a propósito: se cierra sin avisar.
    if privado.en_horario_seguimiento(r.empresa_id, p_ahora) then
      perform privado.avisar_visita(v_vis);
    end if;
    v_total := v_total + 1;
  end loop;
  return v_total;
end;
$$;
revoke all on function privado.revisar_presencias(timestamptz) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-presencia', '* * * * *', 'select privado.revisar_presencias()');
  end if;
end;
$$;

-- El informe diario devuelve también el origen de cada marca (ADR 144 + 145).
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
      select jsonb_agg(jsonb_build_object('tipo', v.tipo, 'local_id', v.local_id, 'local', l.nombre,
               'registrada_en', v.registrada_en, 'origen', v.origen)
             order by v.registrada_en, v.recibida_en)
      from public.visitas_local v
      left join public.locales l on l.id = v.local_id
      where v.empresa_id = p_empresa and v.usuario_id = p_usuario and (v.registrada_en at time zone v_tz)::date = p_fecha),
      '[]'::jsonb));
end;
$$;
revoke all on function public.informe_diario(uuid, uuid, date) from public, anon;
grant execute on function public.informe_diario(uuid, uuid, date) to authenticated;
