-- =====================================================================================
-- ADR 114 – Recorridas de local: tareas relevadas que se vuelven tickets y equipos fuera de servicio.
-- · Dos tipos de pregunta nuevos en los formularios: "tareas" (tareas a programar) y "equipos_local"
--   (equipos del local de la OT). Reglas de valores en packages/shared/src/formularios.ts.
-- · Al ENVIAR una respuesta: un ticket por tarea y por equipo elegido (si la pregunta lo pide), en el local
--   de la OT, creado por quien envía. Si se vuelve a enviar (OT devuelta) no se repiten: cada ticket recuerda
--   su respuesta y su ítem.
-- · El equipo elegido pasa a "Fuera de servicio" (si la pregunta lo pide) y vuelve a "Operativo" cuando se
--   valida la OT que salió de su ticket.
-- · public.iniciar_recorrida: quien tiene recorridas.iniciar empieza una OT de recorrida en un local, ya en
--   curso y asignada a sí mismo, con el formulario elegido.
-- · El Supervisor regional (plantilla y copias) hace recorridas, carga equipos y completa sus OT.
-- =====================================================================================

alter type public.origen_ot add value if not exists 'recorrida';

-- Tipos de pregunta conocidos por la base (estructura mínima, ADR 013).
create or replace function privado.definicion_formulario_valida(p jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object'
     and jsonb_typeof(p -> 'secciones') = 'array'
     and jsonb_array_length(p -> 'secciones') between 1 and 50
     and pg_column_size(p) <= 524288
     and not exists (
       select 1 from jsonb_array_elements(p -> 'secciones') s
       where jsonb_typeof(s) <> 'object'
          or jsonb_typeof(s -> 'id') <> 'string'
          or jsonb_typeof(s -> 'titulo') <> 'string'
          or jsonb_typeof(s -> 'campos') <> 'array'
          or exists (
            select 1 from jsonb_array_elements(s -> 'campos') c
            where jsonb_typeof(c) <> 'object'
               or jsonb_typeof(c -> 'id') <> 'string'
               or jsonb_typeof(c -> 'etiqueta') <> 'string'
               or jsonb_typeof(c -> 'config') <> 'object'
               or (c ->> 'tipo') not in (
                 'texto_corto', 'texto_largo', 'numero', 'fecha', 'hora', 'fecha_hora', 'lista', 'opcion_unica',
                 'opcion_multiple', 'si_no', 'checklist', 'escala', 'medicion', 'archivo', 'imagen', 'firma',
                 'ubicacion', 'qr_equipo', 'tareas', 'equipos_local')));
$$;

-- El ticket recuerda de qué respuesta e ítem salió (no lo puede escribir el cliente: no tiene permiso de columna).
alter table public.tickets
  add column respuesta_id uuid references public.respuestas_formulario (id) on delete set null,
  add column origen_item  text check (origen_item is null or origen_item ~ '^[A-Za-z0-9_:-]{1,120}$');
create unique index tickets_respuesta_item_uq on public.tickets (respuesta_id, origen_item)
  where respuesta_id is not null;

comment on column public.tickets.respuesta_id is 'Respuesta de formulario (recorrida) de la que salió el ticket (ADR 114).';
comment on column public.tickets.origen_item is 'Pregunta e ítem de la respuesta: <campo>:<tarea o equipo> (ADR 114).';

-- -------------------------------------------------------------------------------------
-- Al enviar: tickets y equipos fuera de servicio
-- -------------------------------------------------------------------------------------
create or replace function privado.procesar_relevamiento()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot      public.ordenes_trabajo;
  v_def     jsonb;
  v_campo   jsonb;
  v_item    jsonb;
  v_lista   jsonb;
  v_equipo  public.equipos;
  v_area    uuid;
  v_txt     text;
  v_detalle text;
  v_urg     text;
  v_origen  text;
  v_re_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if new.estado <> 'enviada' or (tg_op = 'UPDATE' and old.estado = 'enviada') then
    return null;
  end if;
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select definicion into v_def from public.formulario_versiones where id = new.formulario_version_id;
  v_origen := E'\n\nRelevado en ' || 'OT-' || lpad(v_ot.numero::text, 6, '0') || ' · ' || v_ot.titulo;

  for v_campo in
    select c from jsonb_array_elements(v_def -> 'secciones') s, jsonb_array_elements(s -> 'campos') c
    where c ->> 'tipo' in ('tareas', 'equipos_local')
  loop
    v_lista := new.valores -> (v_campo ->> 'id');
    if v_lista is null or jsonb_typeof(v_lista) <> 'array' then
      continue;
    end if;
    if jsonb_array_length(v_lista) > 50 then
      raise exception 'Hay demasiadas tareas o equipos en "%".', v_campo ->> 'etiqueta' using errcode = '22023';
    end if;

    if v_campo ->> 'tipo' = 'tareas' then
      for v_item in select x from jsonb_array_elements(v_lista) x loop
        v_txt := btrim(coalesce(v_item ->> 'descripcion', ''));
        v_urg := coalesce(v_item ->> 'urgencia', 'media');
        if jsonb_typeof(v_item) <> 'object' or length(v_txt) < 3 or length(v_txt) > 500
           or coalesce(v_item ->> 'id', '') !~ '^[a-z0-9_]{1,40}$'
           or v_urg not in ('baja', 'media', 'alta', 'urgente') then
          raise exception 'Revisá las tareas de "%": cada una necesita qué hacer y su urgencia.', v_campo ->> 'etiqueta'
            using errcode = '22023';
        end if;
        v_area := null;
        if coalesce(v_item ->> 'especialidad_id', '') ~ v_re_uuid then
          select a.id into v_area from public.areas_gestion a
           where a.id = (v_item ->> 'especialidad_id')::uuid and a.empresa_id = new.empresa_id;
        end if;
        insert into public.tickets (empresa_id, local_id, area_gestion_id, titulo, descripcion, urgencia,
                                    respuesta_id, origen_item)
        values (new.empresa_id, v_ot.local_id, v_area, left(v_txt, 120), left(v_txt || v_origen, 4000),
                v_urg::public.prioridad_ot, new.id, (v_campo ->> 'id') || ':' || (v_item ->> 'id'))
        on conflict (respuesta_id, origen_item) where respuesta_id is not null do nothing;
      end loop;

    else -- equipos_local
      for v_item in select x from jsonb_array_elements(v_lista) x loop
        v_equipo := null;
        if coalesce(v_item ->> 'equipo_id', '') ~ v_re_uuid then
          select * into v_equipo from public.equipos e
           where e.id = (v_item ->> 'equipo_id')::uuid and e.empresa_id = new.empresa_id and e.local_id = v_ot.local_id;
        end if;
        if v_equipo.id is null then
          raise exception 'Uno de los equipos elegidos no es de este local. Elegilo de nuevo.' using errcode = '23514',
            hint = 'equipo_otro_local';
        end if;
        v_detalle := nullif(btrim(left(coalesce(v_item ->> 'detalle', ''), 300)), '');
        if coalesce((v_campo -> 'config' ->> 'crear_tickets')::boolean, true) then
          insert into public.tickets (empresa_id, local_id, equipo_id, area_gestion_id, titulo, descripcion, urgencia,
                                      respuesta_id, origen_item)
          values (new.empresa_id, v_ot.local_id, v_equipo.id, v_equipo.area_gestion_id,
                  left('Fuera de servicio: ' || v_equipo.nombre, 120),
                  left(coalesce(v_detalle, 'El equipo no funciona.') || v_origen, 4000),
                  'alta', new.id, (v_campo ->> 'id') || ':' || v_equipo.id::text)
          on conflict (respuesta_id, origen_item) where respuesta_id is not null do nothing;
        end if;
        if coalesce((v_campo -> 'config' ->> 'marcar_fuera_de_servicio')::boolean, true)
           and v_equipo.estado in ('operativo', 'con_falla') then
          update public.equipos set estado = 'fuera_de_servicio' where id = v_equipo.id;
        end if;
      end loop;
    end if;
  end loop;
  return null;
end;
$$;

create trigger relevamiento after insert or update of estado on public.respuestas_formulario
  for each row execute function privado.procesar_relevamiento();

-- Validada la OT que salió del ticket de un equipo relevado: el equipo vuelve a estar operativo.
create or replace function privado.equipo_reparado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.estado = 'validada' and old.estado is distinct from 'validada' and new.ticket_id is not null then
    update public.equipos e
       set estado = 'operativo'
      from public.tickets t
     where t.id = new.ticket_id and t.respuesta_id is not null and t.equipo_id = e.id
       and e.estado = 'fuera_de_servicio';
  end if;
  return null;
end;
$$;

create trigger equipo_reparado after update of estado on public.ordenes_trabajo
  for each row execute function privado.equipo_reparado();

-- -------------------------------------------------------------------------------------
-- Iniciar una recorrida (la OT queda en curso y asignada a quien la inicia)
-- -------------------------------------------------------------------------------------
create or replace function public.iniciar_recorrida(p_local uuid, p_formulario uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_local public.locales;
  v_yo    uuid := auth.uid();
  v_id    uuid;
begin
  select * into v_local from public.locales where id = p_local;
  if v_local.id is null or v_yo is null
     or not privado.tiene_permiso('recorridas.iniciar', v_local.empresa_id, v_local.id) then
    raise exception 'No tenés permiso para hacer recorridas en este local.' using errcode = '42501';
  end if;
  if privado.alcance_actual('ordenes.ejecutar', v_local.empresa_id) is null then
    raise exception 'Tu rol no puede completar órdenes de trabajo. Pedile a un administrador que lo habilite.'
      using errcode = '42501', hint = 'sin_ejecutar';
  end if;
  if not exists (select 1 from public.formularios f
                 where f.id = p_formulario and f.empresa_id = v_local.empresa_id and f.estado = 'publicado') then
    raise exception 'Elegí un formulario publicado.' using errcode = '22023', hint = 'formulario_no_publicado';
  end if;

  insert into public.ordenes_trabajo (empresa_id, local_id, titulo, descripcion, prioridad, tipo)
  values (v_local.empresa_id, v_local.id, left('Recorrida: ' || v_local.nombre, 120),
          'Recorrida general del local.', 'media', 'preventiva')
  returning id into v_id;
  insert into public.ot_formularios (empresa_id, ot_id, formulario_id, formulario_version_id)
  values (v_local.empresa_id, v_id, p_formulario, p_formulario); -- la versión la fija el trigger
  insert into public.ot_tecnicos (empresa_id, ot_id, usuario_id, principal)
  values (v_local.empresa_id, v_id, v_yo, true);

  perform set_config('app.cambio_estado_ot', 'si', true);
  update public.ordenes_trabajo
     set origen = 'recorrida', estado = 'en_curso', iniciada_en = now()
   where id = v_id;
  perform set_config('app.cambio_estado_ot', '', true);
  insert into public.ot_historial (empresa_id, ot_id, estado_anterior, estado_nuevo, motivo)
  values (v_local.empresa_id, v_id, 'nueva', 'en_curso', 'Recorrida iniciada por quien la hace.');
  perform privado.emitir_evento('ot.estado_cambiado', 'ordenes_trabajo', v_id, v_local.empresa_id,
    jsonb_build_object('de', 'nueva', 'a', 'en_curso'));
  return v_id;
end;
$$;

-- Formularios publicados que sirven para una recorrida (uso "local"), para quien puede iniciarlas aunque no
-- tenga formularios.ver.
create or replace function public.formularios_recorrida(p_empresa uuid)
returns table (id uuid, nombre text)
language sql stable security definer
set search_path = ''
as $$
  select f.id, f.nombre from public.formularios f
  where f.empresa_id = p_empresa and f.estado = 'publicado' and f.uso = 'local'
    and privado.alcance_actual('recorridas.iniciar', p_empresa) is not null
  order by lower(f.nombre);
$$;

revoke all on function public.formularios_recorrida(uuid) from public, anon;
grant execute on function public.formularios_recorrida(uuid) to authenticated;
revoke all on function public.iniciar_recorrida(uuid, uuid) from public, anon;
grant execute on function public.iniciar_recorrida(uuid, uuid) to authenticated;
revoke all on function privado.procesar_relevamiento() from public;
revoke all on function privado.equipo_reparado() from public;

-- -------------------------------------------------------------------------------------
-- Permisos de las plantillas (y de las copias en cada empresa)
-- -------------------------------------------------------------------------------------
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, v.permiso, v.alcance::public.alcance_permiso
from (values
  ('Supervisor regional', 'recorridas.iniciar', 'locales_asignados'),
  ('Supervisor regional', 'ordenes.ejecutar',   'locales_asignados'),
  ('Supervisor regional', 'equipos.crear',      'locales_asignados'),
  ('Administrador',       'recorridas.iniciar', 'empresa')
) as v (rol, permiso, alcance)
join public.roles r on r.nombre = v.rol and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict (rol_id, permiso_codigo) do nothing;
