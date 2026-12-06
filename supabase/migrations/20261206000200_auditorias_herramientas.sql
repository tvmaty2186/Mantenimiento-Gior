-- =====================================================================================
-- Auditorías de herramientas (ADR 041).
-- · Quien tiene herramientas.auditar manda una auditoría a uno, varios o todos los técnicos, con un plazo de
--   24 h como mínimo (pueden estar trabajando).
-- · Inventario inicial: el técnico carga lo que tiene (descripción, foto, asignada o prestada, estado). Queda por
--   validar hasta que el pañol (herramientas.administrar) lo acepta: ahí pasa a herramientas_declaradas.
-- · Control: la lista sale de lo que le entregó el pañol (asignaciones abiertas) + lo declarado y validado.
--   Por cada una: foto nueva obligatoria, estado (bien / dañada / incompleta) y situación (la tengo / la perdí /
--   la presté a otro técnico, que la confirma). Puede sumar "otra que no está en la lista".
-- · Contra trampas: hora del servidor, GPS al enviar y en cada foto, y la foto nueva al lado de la anterior.
-- · El pañol revisa cada ítem (aceptar u observar). Recién al aceptar cambia lo declarado.
-- · Programadas: cuántas por mes y en qué horario; los días los elige el sistema al azar (tarea cada hora).
-- · Todo se escribe con funciones; las tablas solo se leen (salvo los programas).
-- =====================================================================================

-- Pañol y Administrador de las plantillas envían auditorías (las empresas ya creadas también).
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, 'herramientas.auditar', 'empresa'::public.alcance_permiso
from public.roles r
where r.nombre in ('Administrador', 'Pañol / Suministro') and (r.es_plantilla or r.plantilla_origen_id is not null)
on conflict do nothing;

-- Lo que el técnico declaró en un inventario y el pañol validó.
create table public.herramientas_declaradas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  tecnico_id      uuid not null references public.usuarios (id),
  descripcion     text not null check (length(trim(descripcion)) between 2 and 200),
  modalidad       text not null check (modalidad in ('asignacion', 'prestamo')),
  estado          text not null check (estado in ('bien', 'danada', 'incompleta')),
  situacion       text not null default 'activa' check (situacion in ('activa', 'perdida')),
  foto_archivo_id uuid references public.archivos (id),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create index herramientas_declaradas_tecnico_idx on public.herramientas_declaradas (empresa_id, tecnico_id);

create table public.auditoria_programas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  nombre          text not null check (length(trim(nombre)) between 2 and 80),
  tecnicos        uuid[] not null default '{}',   -- vacío = todos los técnicos
  por_mes         integer not null check (por_mes between 1 and 8),
  hora_desde      integer not null check (hora_desde between 0 and 23),
  hora_hasta      integer not null check (hora_hasta between 1 and 24),
  plazo_horas     integer not null default 48 check (plazo_horas between 24 and 168),
  activo          boolean not null default true,
  proxima_en      timestamptz,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  check (hora_hasta > hora_desde)
);

create table public.auditorias_herramienta (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  tipo        text not null check (tipo in ('inicial', 'control')),
  mensaje     text check (mensaje is null or length(mensaje) <= 300),
  origen      text not null default 'manual' check (origen in ('manual', 'programada')),
  programa_id uuid references public.auditoria_programas (id),
  vence_en    timestamptz not null,
  creado_en   timestamptz not null default now(),
  creado_por  uuid default auth.uid(),
  check (vence_en >= creado_en + interval '24 hours')
);
create index auditorias_herr_empresa_idx on public.auditorias_herramienta (empresa_id, creado_en desc);

create table public.auditoria_respuestas (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null references public.empresas (id),
  auditoria_id  uuid not null references public.auditorias_herramienta (id),
  tecnico_id    uuid not null references public.usuarios (id),
  estado        text not null default 'pendiente' check (estado in ('pendiente', 'enviada', 'revisada')),
  enviada_en    timestamptz,
  lat           numeric(9, 6),
  lng           numeric(9, 6),
  precision_m   numeric,
  revisada_en   timestamptz,
  revisada_por  uuid references public.usuarios (id),
  avisado_vence boolean not null default false,
  version       integer not null default 1,
  unique (auditoria_id, tecnico_id)
);
create index auditoria_respuestas_tecnico_idx on public.auditoria_respuestas (empresa_id, tecnico_id, estado);

create table public.auditoria_items (
  id                    uuid primary key default gen_random_uuid(),
  empresa_id            uuid not null references public.empresas (id),
  respuesta_id          uuid not null references public.auditoria_respuestas (id),
  herramienta_id        uuid references public.herramientas (id),
  declarada_id          uuid references public.herramientas_declaradas (id),
  es_nueva              boolean not null default false,
  descripcion           text not null check (length(trim(descripcion)) between 2 and 200),
  modalidad             text check (modalidad in ('asignacion', 'prestamo')),
  estado                text check (estado in ('bien', 'danada', 'incompleta')),
  situacion             text check (situacion in ('la_tengo', 'perdida', 'prestada')),
  prestada_a            uuid references public.usuarios (id),
  confirmacion_prestamo text check (confirmacion_prestamo in ('pendiente', 'confirmada', 'rechazada')),
  foto_archivo_id       uuid references public.archivos (id),
  respondido_en         timestamptz,
  lat                   numeric(9, 6),
  lng                   numeric(9, 6),
  revision              text check (revision in ('aceptada', 'observada')),
  nota_revision         text check (nota_revision is null or length(nota_revision) <= 300),
  revisado_en           timestamptz,
  revisado_por          uuid references public.usuarios (id),
  version               integer not null default 1,
  check (num_nonnulls(herramienta_id, declarada_id) <= 1),
  check (es_nueva = (herramienta_id is null and declarada_id is null)),
  check (situacion is distinct from 'prestada' or prestada_a is not null)
);
create index auditoria_items_respuesta_idx on public.auditoria_items (respuesta_id);
create index auditoria_items_prestada_idx on public.auditoria_items (prestada_a) where prestada_a is not null;

create trigger antes_de_guardar before insert or update on public.herramientas_declaradas for each row execute function privado.antes_de_guardar();
create trigger antes_de_guardar before insert or update on public.auditoria_programas for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.herramientas_declaradas for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.auditoria_programas for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.auditorias_herramienta for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.auditoria_respuestas for each row execute function privado.auditar();
create trigger auditar after insert or update or delete on public.auditoria_items for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.auditorias_herramienta for each row execute function privado.impedir_cambios();

-- ---------------------------------------------------------------- quién ve qué
create or replace function privado.gestiona_auditorias(p_empresa uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.tiene_permiso('herramientas.auditar', p_empresa) or privado.tiene_permiso('herramientas.administrar', p_empresa);
$$;

-- El técnico de la respuesta (con su membresía activa) o quien gestiona.
create or replace function privado.ve_respuesta_auditoria(p_respuesta uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.auditoria_respuestas r
                 where r.id = p_respuesta
                   and ((r.tecnico_id = auth.uid() and privado.es_miembro(r.empresa_id))
                        or privado.gestiona_auditorias(r.empresa_id)));
$$;

alter table public.herramientas_declaradas enable row level security;
alter table public.auditoria_programas enable row level security;
alter table public.auditorias_herramienta enable row level security;
alter table public.auditoria_respuestas enable row level security;
alter table public.auditoria_items enable row level security;

create policy declaradas_ver on public.herramientas_declaradas for select to authenticated
  using (privado.tiene_permiso('herramientas.ver', empresa_id, null, tecnico_id) or privado.gestiona_auditorias(empresa_id));
create policy programas_ver on public.auditoria_programas for select to authenticated
  using (privado.tiene_permiso('herramientas.auditar', empresa_id));
create policy programas_crear on public.auditoria_programas for insert to authenticated
  with check (privado.tiene_permiso('herramientas.auditar', empresa_id));
create policy programas_editar on public.auditoria_programas for update to authenticated
  using (privado.tiene_permiso('herramientas.auditar', empresa_id))
  with check (privado.tiene_permiso('herramientas.auditar', empresa_id));
create policy auditorias_ver on public.auditorias_herramienta for select to authenticated
  using (privado.gestiona_auditorias(empresa_id)
         or exists (select 1 from public.auditoria_respuestas r
                    where r.auditoria_id = auditorias_herramienta.id and r.tecnico_id = auth.uid()));
create policy respuestas_ver on public.auditoria_respuestas for select to authenticated
  using (privado.ve_respuesta_auditoria(id));
create policy items_ver on public.auditoria_items for select to authenticated
  using (privado.ve_respuesta_auditoria(respuesta_id) or (prestada_a = auth.uid() and privado.es_miembro(empresa_id)));

revoke all on public.herramientas_declaradas, public.auditoria_programas, public.auditorias_herramienta,
  public.auditoria_respuestas, public.auditoria_items from anon, authenticated;
grant select on public.herramientas_declaradas, public.auditorias_herramienta, public.auditoria_respuestas,
  public.auditoria_items, public.auditoria_programas to authenticated;
grant insert (empresa_id, nombre, tecnicos, por_mes, hora_desde, hora_hasta, plazo_horas, activo)
  on public.auditoria_programas to authenticated;
grant update (nombre, tecnicos, por_mes, hora_desde, hora_hasta, plazo_horas, activo, proxima_en, version)
  on public.auditoria_programas to authenticated;

-- ---------------------------------------------------------------- archivos: fotos de los ítems
alter table public.archivos drop constraint archivos_entidad_check;
alter table public.archivos add constraint archivos_entidad_check check (entidad in ('documento', 'auditoria_item'));

create or replace function privado.puede_ver_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
  v_resp uuid;
  v_prestada uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.ver', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    select i.respuesta_id, i.prestada_a into v_resp, v_prestada from public.auditoria_items i where i.id = p_id and i.empresa_id = p_empresa;
    return found and (privado.ve_respuesta_auditoria(v_resp) or v_prestada = auth.uid());
  end if;
  return false;
end;
$$;

-- Fotos: solo el técnico de la respuesta, mientras no la envió.
create or replace function privado.puede_subir_entidad(p_entidad text, p_id uuid, p_empresa uuid)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_local uuid;
begin
  if p_entidad = 'documento' then
    select d.local_id into v_local from public.documentos d where d.id = p_id and d.empresa_id = p_empresa;
    return found and (privado.tiene_permiso('documentos.subir', p_empresa, v_local)
                      or privado.tiene_permiso('documentos.administrar', p_empresa));
  elsif p_entidad = 'auditoria_item' then
    return exists (select 1 from public.auditoria_items i join public.auditoria_respuestas r on r.id = i.respuesta_id
                   where i.id = p_id and i.empresa_id = p_empresa and r.tecnico_id = auth.uid()
                     and r.estado = 'pendiente' and privado.es_miembro(p_empresa));
  end if;
  return false;
end;
$$;

-- ---------------------------------------------------------------- crear
-- Crea la auditoría, una respuesta por técnico y, en el control, sus ítems. Sin controles de permiso:
-- la llaman crear_auditoria (con permiso) y la tarea de programadas.
create or replace function privado.crear_auditoria_interna(
  p_empresa uuid, p_tipo text, p_tecnicos uuid[], p_vence timestamptz, p_mensaje text, p_origen text, p_programa uuid)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_resp uuid;
  v_tec uuid;
begin
  if p_tipo not in ('inicial', 'control') then
    raise exception 'Elegí el tipo de auditoría.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_tecnicos), 0) = 0 then
    raise exception 'Elegí al menos un técnico.' using errcode = '22023';
  end if;
  if p_vence < now() + interval '24 hours' then
    raise exception 'El plazo tiene que ser de 24 horas como mínimo.' using errcode = '22023';
  end if;
  insert into public.auditorias_herramienta (empresa_id, tipo, mensaje, origen, programa_id, vence_en)
  values (p_empresa, p_tipo, nullif(trim(p_mensaje), ''), p_origen, p_programa, p_vence)
  returning id into v_id;
  foreach v_tec in array (select array_agg(distinct x) from unnest(p_tecnicos) x) loop
    if not exists (select 1 from public.membresias m where m.usuario_id = v_tec and m.empresa_id = p_empresa and m.activo) then
      raise exception 'Uno de los técnicos no es de la empresa.' using errcode = '22023';
    end if;
    insert into public.auditoria_respuestas (empresa_id, auditoria_id, tecnico_id) values (p_empresa, v_id, v_tec)
    returning id into v_resp;
    if p_tipo = 'control' then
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
      case when p_tipo = 'inicial' then 'Cargá las herramientas que tenés' else 'Auditoría de tus herramientas' end,
      'Tenés tiempo hasta el ' || to_char(p_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI') || '.',
      '/admin/auditorias/respuesta/' || v_resp, 'auditoria_respuestas', v_resp);
  end loop;
  return v_id;
end;
$$;

create or replace function public.crear_auditoria(p_empresa uuid, p_tipo text, p_tecnicos uuid[], p_vence timestamptz, p_mensaje text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.tiene_permiso('herramientas.auditar', p_empresa) then
    raise exception 'No tenés permiso para enviar auditorías.' using errcode = '42501';
  end if;
  return privado.crear_auditoria_interna(p_empresa, p_tipo, p_tecnicos, p_vence, p_mensaje, 'manual', null);
end;
$$;

-- ---------------------------------------------------------------- responder (técnico)
create or replace function privado.respuesta_propia_pendiente(p_respuesta uuid)
returns public.auditoria_respuestas
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.auditoria_respuestas;
begin
  select * into r from public.auditoria_respuestas where id = p_respuesta for update;
  if not found or r.tecnico_id is distinct from auth.uid() or not privado.es_miembro(r.empresa_id) then
    raise exception 'Esta auditoría no es tuya.' using errcode = '42501';
  end if;
  if r.estado <> 'pendiente' then
    raise exception 'Esta auditoría ya se envió.' using errcode = '22023';
  end if;
  return r;
end;
$$;

-- "Tengo otra que no está en la lista" (y cada herramienta del inventario inicial).
create or replace function public.agregar_item_auditoria(p_respuesta uuid, p_descripcion text, p_modalidad text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.auditoria_respuestas;
  v_id uuid;
begin
  r := privado.respuesta_propia_pendiente(p_respuesta);
  if p_modalidad not in ('asignacion', 'prestamo') then
    raise exception 'Elegí si es asignada o prestada.' using errcode = '22023';
  end if;
  insert into public.auditoria_items (empresa_id, respuesta_id, es_nueva, descripcion, modalidad)
  values (r.empresa_id, r.id, true, trim(p_descripcion), p_modalidad)
  returning id into v_id;
  return v_id;
end;
$$;

-- Quitar un ítem que agregó el técnico (antes de enviar).
create or replace function public.quitar_item_auditoria(p_item uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.auditoria_items;
begin
  select * into i from public.auditoria_items where id = p_item;
  if not found then
    raise exception 'Esta auditoría no es tuya.' using errcode = '42501';
  end if;
  perform privado.respuesta_propia_pendiente(i.respuesta_id);
  if not i.es_nueva then
    raise exception 'Solo se quitan las que agregaste vos.' using errcode = '22023';
  end if;
  delete from public.auditoria_items where id = i.id;
end;
$$;

-- Foto, estado y situación de un ítem. La foto tiene que ser de ese ítem; si no se manda, queda la que tenía.
create or replace function public.responder_item_auditoria(
  p_item uuid, p_estado text, p_situacion text, p_prestada_a uuid, p_foto uuid, p_lat numeric, p_lng numeric, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.auditoria_items;
  r public.auditoria_respuestas;
begin
  select * into i from public.auditoria_items where id = p_item for update;
  if not found then
    raise exception 'Esta auditoría no es tuya.' using errcode = '42501';
  end if;
  r := privado.respuesta_propia_pendiente(i.respuesta_id);
  if i.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if p_estado not in ('bien', 'danada', 'incompleta') then
    raise exception 'Elegí cómo está la herramienta.' using errcode = '22023';
  end if;
  if p_situacion not in ('la_tengo', 'perdida', 'prestada') then
    raise exception 'Elegí si la tenés, la perdiste o la prestaste.' using errcode = '22023';
  end if;
  if p_situacion = 'prestada' and (p_prestada_a is null or p_prestada_a = r.tecnico_id or not exists (
       select 1 from public.membresias m where m.usuario_id = p_prestada_a and m.empresa_id = r.empresa_id and m.activo)) then
    raise exception 'Elegí a qué técnico se la prestaste.' using errcode = '22023';
  end if;
  if p_foto is not null and not exists (
       select 1 from public.archivos a where a.id = p_foto and a.entidad = 'auditoria_item' and a.entidad_id = i.id
         and a.tipo_mime like 'image/%') then
    raise exception 'La foto no es de esta herramienta.' using errcode = '22023';
  end if;
  if p_situacion <> 'perdida' and coalesce(p_foto, i.foto_archivo_id) is null then
    raise exception 'Sacale una foto a la herramienta.' using errcode = '22023';
  end if;
  update public.auditoria_items
     set estado = p_estado, situacion = p_situacion,
         prestada_a = case when p_situacion = 'prestada' then p_prestada_a end,
         confirmacion_prestamo = case when p_situacion = 'prestada' then 'pendiente' end,
         foto_archivo_id = coalesce(p_foto, foto_archivo_id),
         respondido_en = now(), lat = p_lat, lng = p_lng, version = version + 1
   where id = i.id;
end;
$$;

create or replace function public.enviar_auditoria(p_respuesta uuid, p_lat numeric, p_lng numeric, p_precision numeric)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r public.auditoria_respuestas;
  v_nombre text;
  i record;
begin
  r := privado.respuesta_propia_pendiente(p_respuesta);
  if not exists (select 1 from public.auditoria_items where respuesta_id = r.id) then
    raise exception 'Cargá al menos una herramienta.' using errcode = '22023';
  end if;
  if exists (select 1 from public.auditoria_items where respuesta_id = r.id and situacion is null) then
    raise exception 'Te faltan herramientas por completar.' using errcode = '22023';
  end if;
  update public.auditoria_respuestas
     set estado = 'enviada', enviada_en = now(), lat = p_lat, lng = p_lng, precision_m = p_precision, version = version + 1
   where id = r.id;
  select coalesce(u.nombre, 'Un técnico') into v_nombre from public.usuarios u where u.id = r.tecnico_id;
  perform privado.avisar_con_permiso('herramientas.administrar', r.empresa_id, null, 'auditoria.respondida',
    v_nombre || ' respondió la auditoría', 'Revisá las fotos y confirmá las diferencias.',
    '/admin/auditorias/respuesta/' || r.id, 'auditoria_respuestas', r.id);
  for i in select * from public.auditoria_items where respuesta_id = r.id and situacion = 'prestada' loop
    perform privado.notificar(r.empresa_id, i.prestada_a, 'auditoria.prestamo',
      v_nombre || ' dice que te prestó una herramienta', i.descripcion || '. Confirmá si la tenés.',
      '/admin/auditorias', 'auditoria_items', i.id);
  end loop;
end;
$$;

-- El técnico que recibió el préstamo confirma (o no) que la tiene.
create or replace function public.confirmar_prestamo_auditoria(p_item uuid, p_la_tengo boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.auditoria_items;
begin
  select * into i from public.auditoria_items where id = p_item for update;
  if not found or i.prestada_a is distinct from auth.uid() or not privado.es_miembro(i.empresa_id) then
    raise exception 'No te prestaron esta herramienta.' using errcode = '42501';
  end if;
  if i.confirmacion_prestamo <> 'pendiente' then
    raise exception 'Ya lo confirmaste.' using errcode = '22023';
  end if;
  update public.auditoria_items
     set confirmacion_prestamo = case when p_la_tengo then 'confirmada' else 'rechazada' end, version = version + 1
   where id = i.id;
end;
$$;

-- ---------------------------------------------------------------- revisar (pañol)
-- Aceptar aplica lo declarado (lo nuevo pasa a herramientas_declaradas); observar lo deja como está.
-- Las herramientas del pañol no cambian solas: el pañol registra la devolución o el estado en su ficha.
create or replace function public.revisar_item_auditoria(p_item uuid, p_resultado text, p_nota text, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  i public.auditoria_items;
  r public.auditoria_respuestas;
  v_decl uuid;
  v_nombre text;
begin
  select * into i from public.auditoria_items where id = p_item for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', i.empresa_id) then
    raise exception 'No tenés permiso para revisar auditorías.' using errcode = '42501';
  end if;
  select * into r from public.auditoria_respuestas where id = i.respuesta_id for update;
  if r.estado = 'pendiente' then
    raise exception 'El técnico todavía no la envió.' using errcode = '22023';
  end if;
  if i.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if p_resultado not in ('aceptada', 'observada') then
    raise exception 'Elegí aceptar u observar.' using errcode = '22023';
  end if;
  if p_resultado = 'observada' and coalesce(trim(p_nota), '') = '' then
    raise exception 'Escribí qué hay que corregir.' using errcode = '22023';
  end if;
  if p_resultado = 'aceptada' and i.revision is distinct from 'aceptada' then
    if i.es_nueva and i.situacion <> 'perdida' then
      -- Si la prestó, la tiene el otro técnico (si lo confirmó); si no, queda a nombre de quien la declaró.
      insert into public.herramientas_declaradas (empresa_id, tecnico_id, descripcion, modalidad, estado, foto_archivo_id)
      values (i.empresa_id,
              case when i.situacion = 'prestada' and i.confirmacion_prestamo = 'confirmada' then i.prestada_a else r.tecnico_id end,
              i.descripcion, coalesce(i.modalidad, 'asignacion'), i.estado, i.foto_archivo_id)
      returning id into v_decl;
    elsif i.declarada_id is not null then
      update public.herramientas_declaradas d
         set estado = i.estado,
             situacion = case when i.situacion = 'perdida' then 'perdida' else 'activa' end,
             tecnico_id = case when i.situacion = 'prestada' and i.confirmacion_prestamo = 'confirmada' then i.prestada_a else d.tecnico_id end,
             foto_archivo_id = coalesce(i.foto_archivo_id, d.foto_archivo_id),
             version = d.version
       where d.id = i.declarada_id;
    end if;
  end if;
  update public.auditoria_items
     set revision = p_resultado, nota_revision = nullif(trim(p_nota), ''), revisado_en = now(), revisado_por = auth.uid(),
         declarada_id = coalesce(v_decl, declarada_id), es_nueva = case when v_decl is not null then false else es_nueva end,
         version = version + 1
   where id = i.id;
  if not exists (select 1 from public.auditoria_items where respuesta_id = r.id and revision is null) and r.estado <> 'revisada' then
    update public.auditoria_respuestas
       set estado = 'revisada', revisada_en = now(), revisada_por = auth.uid(), version = version + 1
     where id = r.id;
    perform privado.notificar(r.empresa_id, r.tecnico_id, 'auditoria.revisada', 'Revisaron tu auditoría de herramientas',
      case when exists (select 1 from public.auditoria_items where respuesta_id = r.id and revision = 'observada')
           then 'Hay herramientas observadas: mirá las notas.' else 'Todo en orden.' end,
      '/admin/auditorias/respuesta/' || r.id, 'auditoria_respuestas', r.id);
  end if;
end;
$$;

-- ---------------------------------------------------------------- programadas
-- Próxima fecha: unos 30/por_mes días después (entre la mitad y una vez y media), un día al azar,
-- a una hora al azar dentro del horario (hora de Argentina).
create or replace function privado.proxima_auditoria(p_desde timestamptz, p_por_mes integer, p_hora_desde integer, p_hora_hasta integer)
returns timestamptz
language plpgsql volatile
set search_path = ''
as $$
declare
  v_dia date;
  v_min integer;
  v_res timestamptz;
begin
  v_dia := ((p_desde + make_interval(secs => (30.0 / p_por_mes) * (0.5 + random()) * 86400))
            at time zone 'America/Argentina/Buenos_Aires')::date;
  v_min := p_hora_desde * 60 + floor(random() * ((p_hora_hasta - p_hora_desde) * 60))::integer;
  v_res := (v_dia + make_interval(mins => v_min)) at time zone 'America/Argentina/Buenos_Aires';
  if v_res <= p_desde then
    v_res := v_res + interval '1 day';
  end if;
  return v_res;
end;
$$;

-- Al crear o cambiar el ritmo o el horario, se recalcula la próxima.
create or replace function privado.programar_auditoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.activo then
    new.proxima_en := null;
  elsif tg_op = 'INSERT' or new.proxima_en is null or new.por_mes <> old.por_mes
        or new.hora_desde <> old.hora_desde or new.hora_hasta <> old.hora_hasta or not old.activo then
    new.proxima_en := privado.proxima_auditoria(now(), new.por_mes, new.hora_desde, new.hora_hasta);
  end if;
  return new;
end;
$$;
create trigger programar before insert or update on public.auditoria_programas
  for each row execute function privado.programar_auditoria();

-- Cada hora: dispara las programadas que llegaron a su hora y avisa las que vencen en menos de 6 horas.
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
      perform privado.crear_auditoria_interna(p.empresa_id, 'control', v_tecnicos,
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

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-auditorias', '41 * * * *', 'select privado.disparar_auditorias()');
  end if;
end $$;

-- ---------------------------------------------------------------- permisos de ejecución
revoke all on function privado.gestiona_auditorias(uuid) from public, anon;
revoke all on function privado.ve_respuesta_auditoria(uuid) from public, anon;
grant execute on function privado.gestiona_auditorias(uuid) to authenticated;
grant execute on function privado.ve_respuesta_auditoria(uuid) to authenticated;
-- Técnicos de la empresa (los que ejecutan sus propias OT): a quién mandar la auditoría o prestar una herramienta.
-- Cualquier integrante de la empresa los ve (solo id y nombre).
create or replace function public.tecnicos_auditoria(p_empresa uuid)
returns table (id uuid, nombre text)
language sql stable security definer
set search_path = ''
as $$
  select distinct u.id, trim(u.nombre || ' ' || u.apellido)
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles ro        on ro.id = m.rol_id and ro.activo
    join public.rol_permisos rp on rp.rol_id = ro.id and rp.permiso_codigo = 'ordenes.ejecutar' and rp.alcance = 'propio'
   where m.empresa_id = p_empresa and m.activo and privado.es_miembro(p_empresa)
   order by 2;
$$;
revoke all on function public.tecnicos_auditoria(uuid) from public, anon;
grant execute on function public.tecnicos_auditoria(uuid) to authenticated;

revoke all on function privado.crear_auditoria_interna(uuid, text, uuid[], timestamptz, text, text, uuid) from public, anon, authenticated;
revoke all on function privado.respuesta_propia_pendiente(uuid) from public, anon, authenticated;
revoke all on function privado.proxima_auditoria(timestamptz, integer, integer, integer) from public, anon;
grant execute on function privado.proxima_auditoria(timestamptz, integer, integer, integer) to authenticated;
revoke all on function privado.programar_auditoria() from public, anon, authenticated;
revoke all on function privado.disparar_auditorias(timestamptz) from public, anon, authenticated;
revoke all on function public.crear_auditoria(uuid, text, uuid[], timestamptz, text) from public, anon;
revoke all on function public.agregar_item_auditoria(uuid, text, text) from public, anon;
revoke all on function public.quitar_item_auditoria(uuid) from public, anon;
revoke all on function public.responder_item_auditoria(uuid, text, text, uuid, uuid, numeric, numeric, integer) from public, anon;
revoke all on function public.enviar_auditoria(uuid, numeric, numeric, numeric) from public, anon;
revoke all on function public.confirmar_prestamo_auditoria(uuid, boolean) from public, anon;
revoke all on function public.revisar_item_auditoria(uuid, text, text, integer) from public, anon;
grant execute on function public.crear_auditoria(uuid, text, uuid[], timestamptz, text) to authenticated;
grant execute on function public.agregar_item_auditoria(uuid, text, text) to authenticated;
grant execute on function public.quitar_item_auditoria(uuid) to authenticated;
grant execute on function public.responder_item_auditoria(uuid, text, text, uuid, uuid, numeric, numeric, integer) to authenticated;
grant execute on function public.enviar_auditoria(uuid, numeric, numeric, numeric) to authenticated;
grant execute on function public.confirmar_prestamo_auditoria(uuid, boolean) to authenticated;
grant execute on function public.revisar_item_auditoria(uuid, text, text, integer) to authenticated;
