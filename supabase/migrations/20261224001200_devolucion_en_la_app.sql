-- La devolución de una herramienta también la firma el técnico en su app (ADR 160).
-- El pañol registra cómo volvió y la herramienta queda libre en el momento; al técnico le llega para firmar.

alter table public.asignaciones_herramienta
  add column devolucion_firmada_en timestamptz,
  add column devolucion_objetada_en timestamptz;
comment on column public.asignaciones_herramienta.devolucion_firmada_en is 'Cuándo firmó el técnico la devolución en su app (ADR 160).';
comment on column public.asignaciones_herramienta.devolucion_objetada_en is 'El técnico avisó que no está de acuerdo con cómo se registró la devolución (ADR 160).';
-- Las de antes se firmaron en el momento, en la pantalla del pañol.
update public.asignaciones_herramienta set devolucion_firmada_en = devuelta_en
 where devuelta_en is not null and confirmada_en is not null and estado_devolucion <> 'no_devuelta';
alter table public.asignaciones_herramienta
  add constraint asignaciones_herr_firma_devolucion check (
    (devolucion_firmada_en is null and devolucion_objetada_en is null)
    or (devuelta_en is not null and confirmada_en is not null and (devolucion_firmada_en is null or devolucion_objetada_en is null)));
create index asignaciones_herr_devolucion_sin_firma_idx on public.asignaciones_herramienta (tecnico_id)
  where devuelta_en is not null and confirmada_en is not null and devolucion_firmada_en is null and devolucion_objetada_en is null;

alter table public.herramienta_movimientos drop constraint herramienta_movimientos_tipo_check;
alter table public.herramienta_movimientos add constraint herramienta_movimientos_tipo_check
  check (tipo in ('entrega', 'recepcion', 'rechazo', 'devolucion', 'firma_devolucion', 'objecion_devolucion', 'extension', 'estado', 'traslado'));

-- "Dañada. Se trabó el mecanismo": lo que el técnico ve y firma.
create function privado.texto_devolucion(p_estado public.estado_devolucion, p_nota text)
returns text
language sql immutable
set search_path = ''
as $$
  select case p_estado when 'ok' then 'Volvió bien' when 'danada' then 'Dañada' when 'incompleta' then 'Incompleta' else 'No la devolvió' end
         || coalesce('. ' || p_nota, '');
$$;
revoke all on function privado.texto_devolucion(public.estado_devolucion, text) from public, anon, authenticated;

drop function public.devolver_herramienta(uuid, public.estado_devolucion, text, text, jsonb, boolean);
create function public.devolver_herramienta(p_asignacion uuid, p_estado public.estado_devolucion, p_nota text)
returns public.estado_herramienta
language plpgsql security definer
set search_path = ''
as $$
declare
  a      public.asignaciones_herramienta;
  h      public.herramientas;
  v_nota text := nullif(left(trim(coalesce(p_nota, '')), 300), '');
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para recibir herramientas.' using errcode = '42501';
  end if;
  if a.devuelta_en is not null then
    raise exception 'Esa herramienta ya se devolvió.' using errcode = '22023';
  end if;
  if p_estado is null then
    raise exception 'Elegí cómo volvió.' using errcode = '22023';
  end if;
  if p_estado <> 'ok' and v_nota is null then
    raise exception 'Contá qué le pasó.' using errcode = '22023';
  end if;
  select * into h from public.herramientas where id = a.herramienta_id for update;

  update public.asignaciones_herramienta set devuelta_en = now(), recibida_por = auth.uid(), estado_devolucion = p_estado,
    nota_devolucion = v_nota, version = a.version where id = a.id;
  update public.herramientas set estado = case p_estado when 'ok' then 'disponible' when 'no_devuelta' then 'extraviada'
    else 'en_reparacion' end::public.estado_herramienta, version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, a.id, 'devolucion', a.tecnico_id, null, null, false, v_nota, null);
  -- Si nunca firmó que la recibió, o no la devolvió, no hay nada para firmar.
  if p_estado <> 'no_devuelta' and a.confirmada_en is not null then
    perform privado.notificar(h.empresa_id, a.tecnico_id, 'herramienta.devuelta', 'Devolviste: ' || h.nombre,
      'Revisá cómo quedó y firmá en tu app. ' || privado.texto_devolucion(p_estado, v_nota),
      '/admin/herramientas/' || h.id, 'asignaciones_herramienta', a.id);
  end if;
  perform privado.emitir_evento('herramienta.devuelta', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'estado', p_estado, 'asignacion_id', a.id));
  return h.estado;
end;
$$;
revoke all on function public.devolver_herramienta(uuid, public.estado_devolucion, text) from public, anon;
grant execute on function public.devolver_herramienta(uuid, public.estado_devolucion, text) to authenticated;

-- Ya nadie firma en la pantalla de otro.
drop function privado.validar_firma_herramienta(text, jsonb, boolean);

-- Lo que la app muestra para firmar, con cómo quedó registrada y quién la recibió.
create function public.devoluciones_para_firmar(p_empresa uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id,
           'herramienta', h.nombre || ' (' || h.codigo || ')',
           'como', privado.texto_devolucion(a.estado_devolucion, a.nota_devolucion),
           'bien', a.estado_devolucion = 'ok',
           'devuelta_en', a.devuelta_en,
           'recibio', coalesce(nullif(trim(concat_ws(' ', u.nombre, u.apellido)), ''), 'El pañol'))
         order by a.devuelta_en desc), '[]'::jsonb)
  from public.asignaciones_herramienta a
  join public.herramientas h on h.id = a.herramienta_id
  left join public.usuarios u on u.id = a.recibida_por
  where a.empresa_id = p_empresa
    and a.tecnico_id = auth.uid()
    and a.devuelta_en is not null
    and a.confirmada_en is not null
    and a.estado_devolucion <> 'no_devuelta'
    and a.devolucion_firmada_en is null
    and a.devolucion_objetada_en is null
    and privado.es_miembro(p_empresa);
$$;
revoke all on function public.devoluciones_para_firmar(uuid) from public, anon;
grant execute on function public.devoluciones_para_firmar(uuid) to authenticated;

-- Firma (p_firma) u objeta (p_motivo): los mismos controles para las dos.
create function privado.responder_devolucion(p_asignacion uuid, p_firma jsonb, p_motivo text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  a        public.asignaciones_herramienta;
  h        public.herramientas;
  v_nombre text;
  v_id     uuid;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or a.tecnico_id is distinct from auth.uid() or not privado.es_miembro(a.empresa_id) then
    raise exception 'Esta devolución no es tuya.' using errcode = '42501';
  end if;
  if a.devuelta_en is null or a.confirmada_en is null or a.estado_devolucion = 'no_devuelta'
     or a.devolucion_firmada_en is not null or a.devolucion_objetada_en is not null then
    raise exception 'Esta devolución ya no está para firmar.' using errcode = '22023';
  end if;
  select coalesce(nullif(trim(concat_ws(' ', nombre, apellido)), ''), 'Técnico') into v_nombre from public.usuarios where id = auth.uid();
  select * into h from public.herramientas where id = a.herramienta_id;
  -- El estado con el que volvió, aunque ya se la hayan dado a otro.
  h.estado := case a.estado_devolucion when 'ok' then 'disponible' else 'en_reparacion' end::public.estado_herramienta;
  if p_motivo is null then
    update public.asignaciones_herramienta set devolucion_firmada_en = now(), version = a.version where id = a.id;
    v_id := privado.movimiento_herramienta(h, a.id, 'firma_devolucion', a.tecnico_id, left(v_nombre, 120), p_firma, false,
      privado.texto_devolucion(a.estado_devolucion, a.nota_devolucion), null);
  else
    update public.asignaciones_herramienta set devolucion_objetada_en = now(), version = a.version where id = a.id;
    v_id := privado.movimiento_herramienta(h, a.id, 'objecion_devolucion', a.tecnico_id, null, null, false, p_motivo, null);
  end if;
  if a.recibida_por is distinct from auth.uid() then
    if p_motivo is null then
      perform privado.notificar(a.empresa_id, a.recibida_por, 'entrega.recibida', v_nombre || ' firmó la devolución: ' || h.nombre,
        null, '/admin/herramientas/' || h.id, 'herramientas', h.id);
    else
      perform privado.notificar(a.empresa_id, a.recibida_por, 'entrega.rechazada', v_nombre || ' no está de acuerdo: ' || h.nombre,
        'Con cómo se registró la devolución. ' || p_motivo, '/admin/herramientas/' || h.id, 'herramientas', h.id);
    end if;
  end if;
  perform privado.emitir_evento(case when p_motivo is null then 'herramienta.devolucion_firmada' else 'herramienta.devolucion_objetada' end,
    'herramientas', h.id, a.empresa_id, jsonb_build_object('tecnico_id', a.tecnico_id, 'asignacion_id', a.id));
  return v_id;
end;
$$;
revoke all on function privado.responder_devolucion(uuid, jsonb, text) from public, anon, authenticated;

create function public.firmar_devolucion(p_asignacion uuid, p_firma jsonb)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
begin
  if not coalesce(privado.firma_valida(p_firma), false) then
    raise exception 'Falta tu firma.' using errcode = '22023';
  end if;
  return privado.responder_devolucion(p_asignacion, p_firma, null);
end;
$$;
revoke all on function public.firmar_devolucion(uuid, jsonb) from public, anon;
grant execute on function public.firmar_devolucion(uuid, jsonb) to authenticated;

create function public.objetar_devolucion(p_asignacion uuid, p_motivo text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_motivo text := nullif(left(trim(coalesce(p_motivo, '')), 250), '');
begin
  if v_motivo is null then
    raise exception 'Contá qué pasó.' using errcode = '22023';
  end if;
  return privado.responder_devolucion(p_asignacion, null, v_motivo);
end;
$$;
revoke all on function public.objetar_devolucion(uuid, text) from public, anon;
grant execute on function public.objetar_devolucion(uuid, text) to authenticated;

-- El inicio de la app suma las devoluciones sin firmar.
CREATE OR REPLACE FUNCTION public.resumen_app(p_empresa uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'devoluciones', jsonb_array_length(public.devoluciones_para_firmar(p_empresa)),
    'herramientas_vencidas', (select count(*) from public.asignaciones_herramienta a
                              where a.empresa_id = p_empresa and a.tecnico_id = v_yo and a.devuelta_en is null
                                and a.devolucion_prevista_en < now()),
    'epp_a_reponer', (select count(*) from public.epp_tecnicos(p_empresa, v_yo) e where e.reponer_el <= v_hoy),
    'pedidos_para_retirar', (select count(*) from public.solicitudes s
                             where s.empresa_id = p_empresa and s.estado = 'para_retirar'
                               and (s.solicitante_id = v_yo or s.para_usuario_id = v_yo)),
    'locales', (select count(*) from public.mis_locales(p_empresa)),
    'vehiculo', privado.resumen_vehiculo(p_empresa),
    'turno_hoy', (select jsonb_build_object('nombre', t.nombre, 'sigla', t.sigla, 'color', t.color, 'tipo', t.tipo,
                                            'inicio', t.inicio, 'fin', t.fin)
                  from public.mis_turnos(p_empresa, v_hoy, v_hoy) t limit 1)
  );
end;
$function$
;
