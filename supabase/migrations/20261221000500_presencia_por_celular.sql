-- =====================================================================================
-- ADR 148 – Llegadas y salidas por celular (arreglo de ADR 145, aviso del dueño del 21/12).
--
-- "El técnico no se fue, está acá, pero figura que se fue": la cuenta de Nahuel estaba abierta en dos celulares.
-- Uno quieto en el local (y quieto la app casi no manda, ADR 056) y otro en viaje a 5,7 km. El sistema mezclaba
-- las posiciones de los dos y tomó las del que viajaba como que el técnico se había ido.
--
--   · La app manda un identificador de cada celular (p_dispositivo). Se guarda en ubicaciones_tecnico.
--   · "Mismo lugar" y "muy seguido" (ADR 056) se miran por celular: uno no le tapa las posiciones al otro.
--   · La visita queda en manos del celular con el que llegó: solo ese celular puede marcar la salida. Los demás
--     pueden confirmar que sigue ahí, pero no que se fue. Sin identificador (versiones viejas de la app) es como antes.
--   · Un salto imposible (más de 100 km/h desde la última vez que estuvo en el local) no cuenta como salida:
--     es un error del GPS.
--   · Las 45 minutos sin ubicación se cuentan desde la última posición del celular de la visita.
-- =====================================================================================

alter table public.ubicaciones_tecnico
  add column dispositivo text check (char_length(dispositivo) <= 64);

alter table privado.presencia_tecnicos
  add column candidato_dispositivo text,
  add column dispositivo           text,
  add column dispositivo_visto_en  timestamptz;

-- -------------------------------------------------------------------------------------
-- registrar_ubicacion con el celular (mismo cuerpo que ADR 056, con p_dispositivo).
-- -------------------------------------------------------------------------------------
drop function public.registrar_ubicacion(uuid, numeric, numeric, numeric, timestamptz, text, boolean, numeric, smallint);

create or replace function public.registrar_ubicacion(
  p_empresa       uuid,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_origen        text default 'seguimiento',
  p_simulada      boolean default false,
  p_velocidad     numeric default null,
  p_bateria       smallint default null,
  p_dispositivo   text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_momento timestamptz := least(coalesce(p_registrada_en, now()), now());
  v_avisos  integer := 0;
  v_nombre  text;
  r         record;
  v_ultima  record;
  v_disp    text := nullif(left(btrim(p_dispositivo), 64), '');
begin
  if v_usuario is null or not exists (
       select 1 from public.membresias m where m.usuario_id = v_usuario and m.empresa_id = p_empresa and m.activo) then
    raise exception 'No sos parte de la empresa.' using errcode = '42501';
  end if;
  if p_origen not in ('seguimiento', 'consulta', 'accion') then
    raise exception 'Origen de ubicación desconocido.' using errcode = '22023';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'La posición no es válida.' using errcode = '22023';
  end if;
  if v_momento < now() - interval '7 days' then
    raise exception 'La posición es muy vieja.' using errcode = '22023';
  end if;
  if p_origen = 'seguimiento' then
    if not privado.en_horario_seguimiento(p_empresa, v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'fuera_de_horario', 'avisos', 0);
    end if;
    if exists (select 1 from public.ubicaciones_tecnico u
               where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
                 and u.dispositivo is not distinct from v_disp
                 and u.registrada_en > v_momento - interval '20 seconds' and u.registrada_en <= v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'muy_seguido', 'avisos', 0);
    end if;
    -- Mismo lugar (ADR 056): a menos de distancia_minima_m de la última guardada y hace menos de 30 minutos.
    select u.lat, u.lng, u.registrada_en into v_ultima
      from public.ubicaciones_tecnico u
     where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
       and u.dispositivo is not distinct from v_disp
       and u.registrada_en <= v_momento
     order by u.registrada_en desc
     limit 1;
    if v_ultima.registrada_en is not null
       and v_ultima.registrada_en > v_momento - interval '30 minutes'
       and privado.distancia_m(p_lat, p_lng, v_ultima.lat, v_ultima.lng) <
           coalesce((select c.distancia_minima_m from public.config_seguimiento c where c.empresa_id = p_empresa), 50) then
      return jsonb_build_object('guardada', false, 'motivo', 'mismo_lugar', 'avisos', 0);
    end if;
  end if;

  insert into public.ubicaciones_tecnico (empresa_id, usuario_id, lat, lng, precision_m, velocidad_mps, bateria,
    simulada, origen, registrada_en, sin_conexion, dispositivo)
  values (p_empresa, v_usuario, round(p_lat, 6), round(p_lng, 6), p_precision, p_velocidad, p_bateria,
    coalesce(p_simulada, false), p_origen::public.motivo_posicion, v_momento, v_momento < now() - interval '2 minutes', v_disp);

  if coalesce(p_simulada, false) or p_precision is null or p_precision > 100 or v_momento < now() - interval '15 minutes' then
    return jsonb_build_object('guardada', true, 'avisos', 0);
  end if;

  select nombre into v_nombre from public.usuarios where id = v_usuario;
  for r in
    select e.id, e.numero, e.creado_por, e.version, s.nombre as sitio, privado.items_entrega(e.id) as items
    from public.entregas_programadas e
    join public.sitios s on s.id = e.sitio_id and s.activo
    where e.empresa_id = p_empresa and e.tecnico_id = v_usuario and e.estado = 'pendiente'
      and (e.avisado_cerca_en is null or e.avisado_cerca_en < now() - interval '4 hours')
      and privado.distancia_m(p_lat, p_lng, s.lat, s.lng) <= s.radio_m
    for update of e
  loop
    perform privado.notificar(p_empresa, v_usuario, 'entrega.cerca',
      format('Estás en %s: retirá tu entrega', r.sitio),
      format('Entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
      '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    if r.creado_por is not null and r.creado_por <> v_usuario then
      perform privado.notificar(p_empresa, r.creado_por, 'entrega.cerca',
        format('%s está en %s', v_nombre, r.sitio),
        format('No te olvides de darle la entrega %s: %s.', r.numero, privado.resumen_items(r.items)),
        '/admin/entregas/' || r.id, 'entregas_programadas', r.id);
    end if;
    update public.entregas_programadas set avisado_cerca_en = now(), version = r.version where id = r.id;
    v_avisos := v_avisos + 1;
  end loop;
  return jsonb_build_object('guardada', true, 'avisos', v_avisos);
end;
$$;
revoke all on function public.registrar_ubicacion(uuid, numeric, numeric, numeric, timestamptz, text, boolean, numeric, smallint, text) from public, anon;
grant execute on function public.registrar_ubicacion(uuid, numeric, numeric, numeric, timestamptz, text, boolean, numeric, smallint, text) to authenticated;

-- -------------------------------------------------------------------------------------
-- Confirmar: al llegar, la visita queda en manos del celular que llegó; al irse, se suelta.
-- -------------------------------------------------------------------------------------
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
         candidato_lng = null, candidato_precision = null, candidato_dist_m = null, candidato_dispositivo = null,
         ultima_dentro_en = case when v_vis.tipo = 'llegada' then v_vis.registrada_en else ultima_dentro_en end,
         dispositivo = case when v_vis.tipo = 'llegada' then st.candidato_dispositivo end,
         dispositivo_visto_en = case when v_vis.tipo = 'llegada' then greatest(st.candidato_desde, st.dispositivo_visto_en) end
   where empresa_id = p_empresa and usuario_id = p_usuario;
  perform privado.avisar_visita(v_vis);
end;
$$;
revoke all on function privado.confirmar_presencia(uuid, uuid, text) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Una posición nueva: ¿llegó, sigue ahí o se fue? Ahora sabe de qué celular viene.
-- -------------------------------------------------------------------------------------
drop function privado.procesar_presencia(uuid, uuid, numeric, numeric, numeric, timestamptz);

create function privado.procesar_presencia(
  p_empresa uuid, p_usuario uuid, p_lat numeric, p_lng numeric, p_precision numeric, p_momento timestamptz,
  p_dispositivo text default null)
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
  v_suyo     boolean;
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
    -- ¿Viene del celular con el que llegó? (Sin celular conocido, cualquiera: como antes.)
    v_suyo := st.dispositivo is null or st.dispositivo is not distinct from p_dispositivo;
    if v_suyo then
      update privado.presencia_tecnicos set dispositivo_visto_en = p_momento
       where empresa_id = p_empresa and usuario_id = p_usuario;
    end if;
    select privado.distancia_m(p_lat, p_lng, l.lat, l.lng) into v_dist_a
      from public.locales l where l.id = v_abierta.local_id and l.lat is not null;
    if v_dist_a is null or v_dist_a - v_tol <= v_radio + 100 then
      -- Sigue en el local (lo diga el celular que sea).
      update privado.presencia_tecnicos
         set ultima_dentro_en = p_momento, candidato_tipo = null, candidato_local_id = null, candidato_desde = null,
             candidato_dispositivo = null
       where empresa_id = p_empresa and usuario_id = p_usuario;
      return;
    end if;
    -- Lejos, pero desde otro celular (otra persona con la misma cuenta, o uno olvidado): no dice que se fue.
    if not v_suyo then
      return;
    end if;
    -- Un salto imposible (más de 100 km/h desde la última vez en el local) es un error del GPS.
    if st.ultima_dentro_en is not null and p_momento > st.ultima_dentro_en
       and v_dist_a - v_tol - v_radio > 27.8 * extract(epoch from p_momento - st.ultima_dentro_en) then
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
             candidato_dist_m = round(v_dist_a), candidato_dispositivo = p_dispositivo
       where empresa_id = p_empresa and usuario_id = p_usuario;
      return;
    end if;
  end if;

  -- Sin visita abierta: ¿está en un local?
  select * into st from privado.presencia_tecnicos where empresa_id = p_empresa and usuario_id = p_usuario;
  select l.id, privado.distancia_m(p_lat, p_lng, l.lat, l.lng) into v_cerca_id, v_cerca_d
    from public.locales l
   where l.empresa_id = p_empresa and l.activo and l.lat is not null and l.lng is not null
   order by privado.distancia_m(p_lat, p_lng, l.lat, l.lng), l.id limit 1;
  if v_cerca_id is null or v_cerca_d - v_tol > v_radio then
    -- Lejos de todo. Si otro celular está esperando confirmar una llegada, no se la borra.
    if st.candidato_tipo = 'llegada' and st.candidato_dispositivo is distinct from p_dispositivo then
      return;
    end if;
    update privado.presencia_tecnicos
       set candidato_tipo = null, candidato_local_id = null, candidato_desde = null, candidato_dispositivo = null
     where empresa_id = p_empresa and usuario_id = p_usuario;
    return;
  end if;
  if st.candidato_tipo = 'llegada' and st.candidato_local_id = v_cerca_id then
    if p_momento - st.candidato_desde >= interval '2 minutes' then
      perform privado.confirmar_presencia(p_empresa, p_usuario);
    end if;
    return;
  end if;
  update privado.presencia_tecnicos
     set candidato_tipo = 'llegada', candidato_local_id = v_cerca_id, candidato_desde = p_momento,
         candidato_lat = round(p_lat, 6), candidato_lng = round(p_lng, 6), candidato_precision = round(p_precision, 1),
         candidato_dist_m = round(v_cerca_d), candidato_dispositivo = p_dispositivo
   where empresa_id = p_empresa and usuario_id = p_usuario;
end;
$$;
revoke all on function privado.procesar_presencia(uuid, uuid, numeric, numeric, numeric, timestamptz, text) from public, anon, authenticated;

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
  perform privado.procesar_presencia(new.empresa_id, new.usuario_id, new.lat, new.lng, new.precision_m,
    new.registrada_en, new.dispositivo);
  return null;
end;
$$;
revoke all on function privado.presencia_al_guardar_ubicacion() from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- Cada minuto: igual que ADR 145, pero los 45 minutos sin ubicación se cuentan desde el celular de la visita.
-- -------------------------------------------------------------------------------------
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
    select p.empresa_id, p.usuario_id,
           coalesce(greatest(p.ultima_dentro_en, p.dispositivo_visto_en), p.ultima_pos_en) as visto
      from privado.presencia_tecnicos p
     where coalesce(p.dispositivo_visto_en, p.ultima_pos_en) < p_ahora - interval '45 minutes'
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
       set candidato_tipo = null, candidato_local_id = null, candidato_desde = null, candidato_dispositivo = null,
           dispositivo = null, dispositivo_visto_en = null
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
