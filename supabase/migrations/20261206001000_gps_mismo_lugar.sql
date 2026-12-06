-- =====================================================================================
-- Seguimiento GPS sin repetir el mismo lugar (ADR 056, pedido del dueño).
-- · Si el técnico está a menos de "distancia mínima" (por defecto 50 m) de su última posición guardada,
--   la nueva NO se guarda: así no se llenan filas iguales mientras trabaja en un local.
-- · Igual se guarda una cada 30 minutos aunque siga quieto, para saber que el celular sigue andando.
-- · Solo para el seguimiento automático: las posiciones de acciones (iniciar OT, firmas…) y de consultas
--   se guardan siempre. Misma regla que mismoLugar() de packages/shared.
-- =====================================================================================

alter table public.config_seguimiento
  add column distancia_minima_m integer not null default 50 check (distancia_minima_m between 10 and 500);
grant insert (distancia_minima_m) on public.config_seguimiento to authenticated;
grant update (distancia_minima_m) on public.config_seguimiento to authenticated;

-- La última posición se busca con el índice que ya existe (empresa_id, usuario_id, registrada_en desc).

create or replace function public.registrar_ubicacion(
  p_empresa       uuid,
  p_lat           numeric,
  p_lng           numeric,
  p_precision     numeric default null,
  p_registrada_en timestamptz default null,
  p_origen        text default 'seguimiento',
  p_simulada      boolean default false,
  p_velocidad     numeric default null,
  p_bateria       smallint default null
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
                 and u.registrada_en > v_momento - interval '20 seconds' and u.registrada_en <= v_momento) then
      return jsonb_build_object('guardada', false, 'motivo', 'muy_seguido', 'avisos', 0);
    end if;
    -- Mismo lugar (ADR 056): a menos de distancia_minima_m de la última guardada y hace menos de 30 minutos.
    select u.lat, u.lng, u.registrada_en into v_ultima
      from public.ubicaciones_tecnico u
     where u.empresa_id = p_empresa and u.usuario_id = v_usuario and u.origen = 'seguimiento'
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
    simulada, origen, registrada_en, sin_conexion)
  values (p_empresa, v_usuario, round(p_lat, 6), round(p_lng, 6), p_precision, p_velocidad, p_bateria,
    coalesce(p_simulada, false), p_origen::public.motivo_posicion, v_momento, v_momento < now() - interval '2 minutes');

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
