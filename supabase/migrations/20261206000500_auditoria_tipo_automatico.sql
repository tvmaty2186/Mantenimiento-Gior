-- =====================================================================================
-- Tipo de auditoría automático por técnico (ADR 048, pedido del dueño).
-- · Ya no lo elige el pañol: a cada técnico le llega una INICIAL si todavía no tiene lista de herramientas
--   (ni asignadas por el pañol ni declaradas por él) y un CONTROL si ya la tiene (con su lista cargada).
-- · El tipo se guarda en cada respuesta (auditoria_respuestas.tipo). La auditoría queda 'inicial', 'control'
--   o 'mixta' (si le tocó inicial a unos y control a otros).
-- =====================================================================================

alter table public.auditoria_respuestas add column tipo text check (tipo in ('inicial', 'control'));
update public.auditoria_respuestas r set tipo = a.tipo from public.auditorias_herramienta a where a.id = r.auditoria_id;
alter table public.auditoria_respuestas alter column tipo set not null;

alter table public.auditorias_herramienta drop constraint auditorias_herramienta_tipo_check;
alter table public.auditorias_herramienta add constraint auditorias_herramienta_tipo_check
  check (tipo in ('inicial', 'control', 'mixta'));

-- ¿El técnico ya tiene lista de herramientas?
create or replace function privado.tiene_lista_herramientas(p_empresa uuid, p_tecnico uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.asignaciones_herramienta a
                  where a.empresa_id = p_empresa and a.tecnico_id = p_tecnico and a.devuelta_en is null)
      or exists (select 1 from public.herramientas_declaradas d
                  where d.empresa_id = p_empresa and d.tecnico_id = p_tecnico and d.situacion = 'activa');
$$;

drop function public.crear_auditoria(uuid, text, uuid[], timestamptz, text);
drop function privado.crear_auditoria_interna(uuid, text, uuid[], timestamptz, text, text, uuid);

create function privado.crear_auditoria_interna(
  p_empresa uuid, p_tecnicos uuid[], p_vence timestamptz, p_mensaje text, p_origen text, p_programa uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_resp uuid;
  v_tec uuid;
  v_tipo text;
  v_tecnicos uuid[] := (select array_agg(distinct x) from unnest(p_tecnicos) x);
  v_con_lista uuid[];
begin
  if coalesce(cardinality(v_tecnicos), 0) = 0 then
    raise exception 'Elegí al menos un técnico.' using errcode = '22023';
  end if;
  if p_vence < now() + interval '24 hours' then
    raise exception 'El plazo tiene que ser de 24 horas como mínimo.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_tecnicos) t
              where not exists (select 1 from public.membresias m where m.usuario_id = t and m.empresa_id = p_empresa and m.activo)) then
    raise exception 'Uno de los técnicos no es de la empresa.' using errcode = '22023';
  end if;
  -- Quién ya tiene lista (control) y quién no (inicial). La auditoría (inmutable) nace con el tipo final.
  v_con_lista := coalesce((select array_agg(t) from unnest(v_tecnicos) t where privado.tiene_lista_herramientas(p_empresa, t)), '{}');
  insert into public.auditorias_herramienta (empresa_id, tipo, mensaje, origen, programa_id, vence_en)
  values (p_empresa,
          case when cardinality(v_con_lista) = cardinality(v_tecnicos) then 'control'
               when cardinality(v_con_lista) = 0 then 'inicial' else 'mixta' end,
          nullif(trim(p_mensaje), ''), p_origen, p_programa, p_vence)
  returning id into v_id;
  foreach v_tec in array v_tecnicos loop
    v_tipo := case when v_tec = any (v_con_lista) then 'control' else 'inicial' end;
    insert into public.auditoria_respuestas (empresa_id, auditoria_id, tecnico_id, tipo) values (p_empresa, v_id, v_tec, v_tipo)
    returning id into v_resp;
    if v_tipo = 'control' then
      insert into public.auditoria_items (empresa_id, respuesta_id, herramienta_id, descripcion, modalidad)
      select p_empresa, v_resp, h.id, h.codigo || ' · ' || h.nombre, a.modalidad
        from public.asignaciones_herramienta a join public.herramientas h on h.id = a.herramienta_id
       where a.empresa_id = p_empresa and a.tecnico_id = v_tec and a.devuelta_en is null;
      insert into public.auditoria_items (empresa_id, respuesta_id, declarada_id, descripcion, modalidad)
      select p_empresa, v_resp, d.id, d.descripcion, d.modalidad
        from public.herramientas_declaradas d
       where d.empresa_id = p_empresa and d.tecnico_id = v_tec and d.situacion = 'activa';
    end if;
    perform privado.notificar(p_empresa, v_tec, 'auditoria.recibida',
      case when v_tipo = 'inicial' then 'Cargá las herramientas que tenés' else 'Auditoría de tus herramientas' end,
      'Tenés tiempo hasta el ' || to_char(p_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') || '.',
      '/admin/auditorias/respuesta/' || v_resp, 'auditoria_respuestas', v_resp);
  end loop;
  return v_id;
end;
$$;

create function public.crear_auditoria(p_empresa uuid, p_tecnicos uuid[], p_vence timestamptz, p_mensaje text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('herramientas.auditar', p_empresa) then
    raise exception 'No tenés permiso para enviar auditorías.' using errcode = '42501';
  end if;
  return privado.crear_auditoria_interna(p_empresa, p_tecnicos, p_vence, p_mensaje, 'manual', null);
end;
$$;

-- Igual que antes, pero el tipo lo decide cada técnico.
create or replace function privado.disparar_auditorias(p_ahora timestamptz default now())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  p public.auditoria_programas;
  v_tecnicos uuid[];
  v_creadas integer := 0;
  r record;
begin
  for p in select * from public.auditoria_programas where activo and proxima_en <= p_ahora for update skip locked loop
    v_tecnicos := case when cardinality(p.tecnicos) > 0
                       then (select array_agg(t) from unnest(p.tecnicos) t
                             where exists (select 1 from public.membresias m where m.usuario_id = t and m.empresa_id = p.empresa_id and m.activo))
                       else (select array_agg(distinct m.usuario_id)   -- todos: quienes ejecutan sus propias OT
                               from public.membresias m
                               join public.usuarios u      on u.id = m.usuario_id and u.activo
                               join public.roles ro        on ro.id = m.rol_id and ro.activo
                               join public.rol_permisos rp on rp.rol_id = ro.id and rp.permiso_codigo = 'ordenes.ejecutar'
                                                          and rp.alcance = 'propio'
                              where m.empresa_id = p.empresa_id and m.activo) end;
    if coalesce(cardinality(v_tecnicos), 0) > 0 then
      perform privado.crear_auditoria_interna(p.empresa_id, v_tecnicos,
        p_ahora + make_interval(hours => p.plazo_horas), 'Auditoría programada: ' || p.nombre, 'programada', p.id);
      v_creadas := v_creadas + 1;
    end if;
    update public.auditoria_programas
       set proxima_en = privado.proxima_auditoria(p_ahora, p.por_mes, p.hora_desde, p.hora_hasta), version = p.version
     where id = p.id;
  end loop;
  for r in select x.id, x.empresa_id, x.tecnico_id, a.vence_en
             from public.auditoria_respuestas x join public.auditorias_herramienta a on a.id = x.auditoria_id
            where x.estado = 'pendiente' and not x.avisado_vence
              and a.vence_en > p_ahora and a.vence_en <= p_ahora + interval '6 hours' loop
    perform privado.notificar(r.empresa_id, r.tecnico_id, 'auditoria.por_vencer', 'Tu auditoría de herramientas vence pronto',
      'Vence el ' || to_char(r.vence_en at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') || '.',
      '/admin/auditorias/respuesta/' || r.id, 'auditoria_respuestas', r.id);
    update public.auditoria_respuestas set avisado_vence = true where id = r.id;
  end loop;
  return v_creadas;
end;
$$;

revoke all on function privado.tiene_lista_herramientas(uuid, uuid) from public, anon, authenticated;
revoke all on function privado.crear_auditoria_interna(uuid, uuid[], timestamptz, text, text, uuid) from public, anon, authenticated;
revoke all on function public.crear_auditoria(uuid, uuid[], timestamptz, text) from public, anon;
grant execute on function public.crear_auditoria(uuid, uuid[], timestamptz, text) to authenticated;
