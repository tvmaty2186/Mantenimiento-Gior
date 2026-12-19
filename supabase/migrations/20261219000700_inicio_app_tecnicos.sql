-- ADR 121: inicio de la app de técnicos con botones y cantidades pendientes.
-- Tres funciones de solo lectura, siempre sobre la persona de la sesión (nunca sobre otra):
--   public.resumen_app(empresa)          → cantidades para las burbujas rojas y el turno de hoy.
--   public.mis_turnos(empresa, desde, hasta) → los turnos propios con su ficha (nombre, sigla, color).
--   public.mis_locales(empresa)          → los locales que la persona tiene a cargo.
-- Hacen falta como funciones porque con alcance "propio" el técnico ve sus turnos pero no las fichas, y los
-- locales a cargo vienen de dos lugares (técnico del local y personal del local, ADR 088).

-- Hora de Argentina para "hoy".
create or replace function privado.hoy_ar()
returns date
language sql stable
set search_path = ''
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

-- -------------------------------------------------------------------------------------
-- Mis turnos: del día "desde" al día "hasta" (a lo sumo 62 días).
-- -------------------------------------------------------------------------------------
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
    select coalesce(t.fecha, (t.inicio at time zone 'America/Argentina/Buenos_Aires')::date),
           t.inicio, t.fin,
           coalesce(f.nombre, case t.tipo when 'trabajo' then 'Turno' when 'guardia_activa' then 'Guardia'
             when 'guardia_pasiva' then 'Guardia pasiva' when 'vacaciones' then 'Vacaciones'
             when 'licencia' then 'Licencia' else 'Franco' end),
           coalesce(f.sigla, ''),
           coalesce(f.color, '#4b5260'),
           coalesce(f.tipo::text, t.tipo::text),
           t.nota
    from public.turnos t
    left join public.fichas_turno f on f.id = t.ficha_id
    where t.empresa_id = p_empresa
      and t.usuario_id = auth.uid()
      and coalesce(t.fecha, (t.inicio at time zone 'America/Argentina/Buenos_Aires')::date) between p_desde and p_hasta
    order by 1, t.inicio;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Mis locales: los que tengo como técnico (tecnico_locales) o a cargo como personal del local (membresia_locales).
-- -------------------------------------------------------------------------------------
create or replace function public.mis_locales(p_empresa uuid)
returns table (
  id uuid,
  nombre text,
  marca text,
  direccion text,
  localidad text,
  telefono text,
  horario text,
  lat numeric,
  lng numeric,
  ot_abiertas integer
)
language sql stable security definer
set search_path = ''
as $$
  with mios as (
    select tl.local_id from public.tecnico_locales tl
    where tl.empresa_id = p_empresa and tl.usuario_id = auth.uid()
    union
    select ml.local_id from public.membresia_locales ml
    join public.membresias m on m.id = ml.membresia_id
    where m.empresa_id = p_empresa and m.usuario_id = auth.uid() and m.activo
  )
  select l.id, l.nombre, l.marca, l.direccion, l.localidad, l.telefono, l.horario, l.lat, l.lng,
         (select count(*)::int from public.ordenes_trabajo o
          join public.ot_tecnicos ot on ot.ot_id = o.id and ot.usuario_id = auth.uid()
          where o.local_id = l.id and o.estado in ('asignada', 'en_curso', 'pausada'))
  from mios
  join public.locales l on l.id = mios.local_id
  where l.empresa_id = p_empresa and l.activo and privado.es_miembro(p_empresa)
  order by l.nombre;
$$;

-- -------------------------------------------------------------------------------------
-- Resumen para el inicio: cantidades pendientes y el turno de hoy. Las OT se cuentan en el celular
-- (con lo hecho sin señal), por eso no van acá.
-- -------------------------------------------------------------------------------------
create or replace function public.resumen_app(p_empresa uuid)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_yo uuid := auth.uid();
  v_hoy date := privado.hoy_ar();
begin
  if v_yo is null or not privado.es_miembro(p_empresa) then
    raise exception 'Sin acceso a la empresa' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'avisos', (select count(*) from public.notificaciones n
               where n.empresa_id = p_empresa and n.usuario_id = v_yo and n.leida_en is null),
    'auditorias', (select count(*) from public.auditoria_respuestas r
                   where r.empresa_id = p_empresa and r.tecnico_id = v_yo and r.estado = 'pendiente')
                + (select count(*) from public.auditoria_items i
                   join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.empresa_id = p_empresa and i.prestada_a = v_yo
                     and i.confirmacion_prestamo = 'pendiente' and r.estado <> 'pendiente'),
    'entregas', coalesce(jsonb_array_length(public.entregas_para_confirmar(p_empresa)), 0),
    'herramientas_vencidas', (select count(*) from public.asignaciones_herramienta a
                              where a.empresa_id = p_empresa and a.tecnico_id = v_yo and a.devuelta_en is null
                                and a.devolucion_prevista_en < now()),
    'epp_a_reponer', (select count(*) from public.epp_tecnicos(p_empresa, v_yo) e where e.reponer_el <= v_hoy),
    'pedidos_para_retirar', (select count(*) from public.solicitudes s
                             where s.empresa_id = p_empresa and s.estado = 'para_retirar'
                               and (s.solicitante_id = v_yo or s.para_usuario_id = v_yo)),
    'locales', (select count(*) from public.mis_locales(p_empresa)),
    'turno_hoy', (select jsonb_build_object('nombre', t.nombre, 'sigla', t.sigla, 'color', t.color, 'tipo', t.tipo,
                                            'inicio', t.inicio, 'fin', t.fin)
                  from public.mis_turnos(p_empresa, v_hoy, v_hoy) t limit 1)
  );
end;
$$;

revoke all on function privado.hoy_ar() from public, anon;
grant execute on function privado.hoy_ar() to authenticated;
revoke all on function public.mis_turnos(uuid, date, date) from public, anon;
grant execute on function public.mis_turnos(uuid, date, date) to authenticated;
revoke all on function public.mis_locales(uuid) from public, anon;
grant execute on function public.mis_locales(uuid) to authenticated;
revoke all on function public.resumen_app(uuid) from public, anon;
grant execute on function public.resumen_app(uuid) to authenticated;
