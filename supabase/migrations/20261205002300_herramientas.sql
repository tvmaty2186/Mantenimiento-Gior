-- =====================================================================================
-- Herramientas con identificación individual, asignaciones y préstamos (RF-STK-07/08, ADR 036).
-- · herramientas: código (va en el QR), nombre, marca, nº de serie, modalidad permitida
--   (asignación / préstamo / ambas), plazo del préstamo y estado. El estado solo cambia con las funciones.
-- · asignaciones_herramienta: quién la tiene, desde cuándo, hasta cuándo (préstamo) y cómo volvió.
--   Una sola abierta por herramienta. Se escriben solo con las funciones de abajo.
-- · herramienta_movimientos (evidencia inmutable): entrega, devolución, extensión y cambio de estado,
--   con la firma del técnico, la hora del servidor y la huella del contenido.
-- · Avisos: préstamo por vencer (24 h antes) al técnico; vencido al técnico y al pañol (cada hora con pg_cron).
-- =====================================================================================

create type public.estado_herramienta as enum ('disponible', 'asignada', 'prestada', 'en_reparacion', 'baja', 'extraviada');
create type public.modalidad_herramienta as enum ('asignacion', 'prestamo', 'ambas');
create type public.estado_devolucion as enum ('ok', 'danada', 'incompleta', 'no_devuelta');

create table public.herramientas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  codigo          text not null check (codigo ~ '^[A-Za-z0-9._-]{1,30}$'),
  nombre          text not null check (length(trim(nombre)) between 1 and 120),
  marca           text check (marca is null or length(marca) <= 60),
  nro_serie       text check (nro_serie is null or length(nro_serie) <= 60),
  modalidad       public.modalidad_herramienta not null default 'ambas',
  plazo_dias      smallint not null default 7 check (plazo_dias between 1 and 365),
  notas           text check (notas is null or length(notas) <= 500),
  estado          public.estado_herramienta not null default 'disponible',
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, codigo)
);
create index herramientas_estado_idx on public.herramientas (empresa_id, estado);

create table public.asignaciones_herramienta (
  id                     uuid primary key default gen_random_uuid(),
  empresa_id             uuid not null references public.empresas (id),
  herramienta_id         uuid not null references public.herramientas (id),
  tecnico_id             uuid not null references public.usuarios (id),
  modalidad              text not null check (modalidad in ('asignacion', 'prestamo')),
  motivo                 text check (motivo is null or length(motivo) <= 300),
  ot_id                  uuid references public.ordenes_trabajo (id),
  local_id               uuid references public.locales (id),
  entregada_en           timestamptz not null default now(),
  entregada_por          uuid not null references public.usuarios (id),
  devolucion_prevista_en timestamptz,
  avisado_vence_en       timestamptz,
  avisado_vencido_en     timestamptz,
  devuelta_en            timestamptz,
  recibida_por           uuid references public.usuarios (id),
  estado_devolucion      public.estado_devolucion,
  nota_devolucion        text check (nota_devolucion is null or length(nota_devolucion) <= 300),
  version                integer not null default 1,
  creado_en              timestamptz not null default now(),
  creado_por             uuid,
  actualizado_en         timestamptz not null default now(),
  actualizado_por        uuid,
  check ((modalidad = 'prestamo') = (devolucion_prevista_en is not null)),
  check ((devuelta_en is null) = (estado_devolucion is null))
);
-- Una herramienta está en manos de una sola persona a la vez.
create unique index asignaciones_herr_abierta_idx on public.asignaciones_herramienta (herramienta_id) where devuelta_en is null;
create index asignaciones_herr_tecnico_idx on public.asignaciones_herramienta (empresa_id, tecnico_id) where devuelta_en is null;
create index asignaciones_herr_vence_idx on public.asignaciones_herramienta (devolucion_prevista_en)
  where devuelta_en is null and modalidad = 'prestamo';

create table public.herramienta_movimientos (
  id             uuid primary key default gen_random_uuid(),
  empresa_id     uuid not null references public.empresas (id),
  herramienta_id uuid not null references public.herramientas (id),
  asignacion_id  uuid references public.asignaciones_herramienta (id),
  tipo           text not null check (tipo in ('entrega', 'devolucion', 'extension', 'estado')),
  estado         public.estado_herramienta not null,
  tecnico_id     uuid references public.usuarios (id),
  nombre_firma   text check (nombre_firma is null or length(trim(nombre_firma)) between 2 and 120),
  firma          jsonb,
  firma_escrita  boolean not null default false,
  comentario     text check (comentario is null or length(comentario) <= 300),
  vence_en       timestamptz,
  usuario_id     uuid not null references public.usuarios (id),
  hora_servidor  timestamptz not null default now(),
  hash_contenido text not null check (hash_contenido ~ '^[0-9a-f]{64}$')
);
create index herramienta_mov_idx on public.herramienta_movimientos (herramienta_id, hora_servidor);

create or replace function privado.validar_herramienta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'La empresa de una herramienta no se puede cambiar.' using errcode = '42501';
  end if;
  new.codigo := upper(new.codigo);
  new.nombre := trim(new.nombre);
  new.marca := nullif(trim(coalesce(new.marca, '')), '');
  new.nro_serie := nullif(trim(coalesce(new.nro_serie, '')), '');
  new.notas := nullif(trim(coalesce(new.notas, '')), '');
  return new;
end;
$$;

create trigger antes_de_guardar before insert or update on public.herramientas for each row execute function privado.antes_de_guardar();
create trigger validar before insert or update on public.herramientas for each row execute function privado.validar_herramienta();
create trigger auditar after insert or update or delete on public.herramientas for each row execute function privado.auditar();
create trigger antes_de_guardar before insert or update on public.asignaciones_herramienta for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.asignaciones_herramienta for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.herramienta_movimientos for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.herramienta_movimientos for each row execute function privado.auditar();

-- -------------------------------------------------------------------------------------
-- Quién ve qué: el pañol y quien ve toda la empresa ven todo; el técnico, lo que tiene o tuvo.
-- -------------------------------------------------------------------------------------
create or replace function privado.tuvo_herramienta(p_herramienta uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.asignaciones_herramienta a
    where a.herramienta_id = p_herramienta
      and privado.tiene_permiso('herramientas.ver', a.empresa_id, a.local_id, a.tecnico_id));
$$;

alter table public.herramientas enable row level security;
alter table public.asignaciones_herramienta enable row level security;
alter table public.herramienta_movimientos enable row level security;

create policy herramientas_ver on public.herramientas for select to authenticated
  using (privado.tiene_permiso('herramientas.ver', empresa_id) or privado.tiene_permiso('herramientas.administrar', empresa_id)
         or privado.tuvo_herramienta(id));
create policy herramientas_crear on public.herramientas for insert to authenticated
  with check (privado.tiene_permiso('herramientas.administrar', empresa_id));
create policy herramientas_editar on public.herramientas for update to authenticated
  using (privado.tiene_permiso('herramientas.administrar', empresa_id))
  with check (privado.tiene_permiso('herramientas.administrar', empresa_id));

create policy asignaciones_herr_ver on public.asignaciones_herramienta for select to authenticated
  using (privado.tiene_permiso('herramientas.ver', empresa_id, local_id, tecnico_id)
         or privado.tiene_permiso('herramientas.administrar', empresa_id));
create policy herramienta_mov_ver on public.herramienta_movimientos for select to authenticated
  using (privado.tiene_permiso('herramientas.ver', empresa_id, null, tecnico_id)
         or privado.tiene_permiso('herramientas.administrar', empresa_id));

revoke all on public.herramientas, public.asignaciones_herramienta, public.herramienta_movimientos from anon, authenticated;
grant select on public.herramientas, public.asignaciones_herramienta, public.herramienta_movimientos to authenticated;
-- El estado no se escribe directo: lo cambian las funciones.
grant insert (empresa_id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias, notas) on public.herramientas to authenticated;
grant update (codigo, nombre, marca, nro_serie, modalidad, plazo_dias, notas, version) on public.herramientas to authenticated;

-- -------------------------------------------------------------------------------------
-- Ayudas
-- -------------------------------------------------------------------------------------
create or replace function privado.movimiento_herramienta(
  h public.herramientas, p_asignacion uuid, p_tipo text, p_tecnico uuid, p_nombre text, p_firma jsonb,
  p_firma_escrita boolean, p_comentario text, p_vence timestamptz)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id   uuid := gen_random_uuid();
  v_coment text := nullif(left(trim(coalesce(p_comentario, '')), 300), '');
  v_firma jsonb := case when coalesce(p_firma_escrita, false) then null else p_firma end;
begin
  insert into public.herramienta_movimientos (id, empresa_id, herramienta_id, asignacion_id, tipo, estado, tecnico_id,
    nombre_firma, firma, firma_escrita, comentario, vence_en, usuario_id, hash_contenido)
  values (v_id, h.empresa_id, h.id, p_asignacion, p_tipo, h.estado, p_tecnico, p_nombre, v_firma,
    coalesce(p_firma_escrita, false), v_coment, p_vence, auth.uid(),
    encode(sha256(convert_to(concat_ws('|', v_id, h.id, p_asignacion, p_tipo, h.estado, p_tecnico, p_nombre,
      v_firma::text, coalesce(p_firma_escrita, false), v_coment, p_vence, auth.uid()), 'UTF8')), 'hex'));
  return v_id;
end;
$$;

-- Firma de quien entrega o devuelve: nombre y trazo, o la casilla "firmo escribiendo mi nombre".
create or replace function privado.validar_firma_herramienta(p_nombre text, p_firma jsonb, p_firma_escrita boolean)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if length(trim(coalesce(p_nombre, ''))) < 2 then
    raise exception 'Escribí el nombre de quien firma.' using errcode = '22023';
  end if;
  if not coalesce(p_firma_escrita, false) and not privado.firma_valida(p_firma) then
    raise exception 'Falta la firma.' using errcode = '22023';
  end if;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Entregar: asignación permanente o préstamo con fecha de devolución. El técnico firma.
-- -------------------------------------------------------------------------------------
create or replace function public.entregar_herramienta(
  p_herramienta uuid, p_tecnico uuid, p_modalidad text, p_vence timestamptz, p_motivo text, p_ot uuid, p_local uuid,
  p_nombre text, p_firma jsonb, p_firma_escrita boolean default false)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  h       public.herramientas;
  v_vence timestamptz;
  v_id    uuid;
begin
  select * into h from public.herramientas where id = p_herramienta for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', h.empresa_id) then
    raise exception 'No tenés permiso para entregar herramientas.' using errcode = '42501';
  end if;
  if h.estado <> 'disponible' then
    raise exception 'La herramienta no está disponible.' using errcode = '22023';
  end if;
  if p_modalidad not in ('asignacion', 'prestamo')
     or (h.modalidad <> 'ambas' and h.modalidad::text <> p_modalidad) then
    raise exception 'Esta herramienta no se entrega de esa forma.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.membresias m join public.usuarios u on u.id = m.usuario_id and u.activo
                 where m.usuario_id = p_tecnico and m.empresa_id = h.empresa_id and m.activo) then
    raise exception 'Elegí una persona activa de la empresa.' using errcode = '22023';
  end if;
  if p_local is not null and not exists (select 1 from public.locales l where l.id = p_local and l.empresa_id = h.empresa_id) then
    raise exception 'El local no es de la empresa.' using errcode = '22023';
  end if;
  if p_ot is not null and not exists (select 1 from public.ordenes_trabajo o where o.id = p_ot and o.empresa_id = h.empresa_id) then
    raise exception 'La OT no es de la empresa.' using errcode = '22023';
  end if;
  if p_modalidad = 'prestamo' then
    v_vence := coalesce(p_vence, now() + make_interval(days => h.plazo_dias));
    if v_vence <= now() or v_vence > now() + interval '366 days' then
      raise exception 'La devolución tiene que ser en el próximo año.' using errcode = '22023';
    end if;
  end if;
  perform privado.validar_firma_herramienta(p_nombre, p_firma, p_firma_escrita);

  insert into public.asignaciones_herramienta (empresa_id, herramienta_id, tecnico_id, modalidad, motivo, ot_id, local_id,
    entregada_por, devolucion_prevista_en)
  values (h.empresa_id, h.id, p_tecnico, p_modalidad, nullif(left(trim(coalesce(p_motivo, '')), 300), ''), p_ot, p_local,
    auth.uid(), v_vence)
  returning id into v_id;

  update public.herramientas set estado = case p_modalidad when 'prestamo' then 'prestada' else 'asignada' end::public.estado_herramienta,
    version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, v_id, 'entrega', p_tecnico, trim(p_nombre), p_firma, p_firma_escrita, p_motivo, v_vence);
  perform privado.notificar(h.empresa_id, p_tecnico, 'herramienta.entregada',
    case p_modalidad when 'prestamo' then 'Te prestaron: ' else 'Tenés a cargo: ' end || h.nombre,
    case when v_vence is null then 'Queda a tu cargo hasta que la devuelvas.'
         else 'Devolvela antes del ' || to_char(v_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI') || '.' end,
    '/admin/herramientas/' || h.id, 'herramientas', h.id);
  perform privado.emitir_evento('herramienta.entregada', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', p_tecnico, 'modalidad', p_modalidad, 'asignacion_id', v_id));
  return v_id;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Devolver: el técnico firma y el pañol dice cómo volvió.
-- ok → disponible; dañada o incompleta → en reparación; no devuelta → extraviada (sin firma).
-- -------------------------------------------------------------------------------------
create or replace function public.devolver_herramienta(
  p_asignacion uuid, p_estado public.estado_devolucion, p_nota text, p_nombre text, p_firma jsonb,
  p_firma_escrita boolean default false)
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
  if p_estado <> 'no_devuelta' then
    perform privado.validar_firma_herramienta(p_nombre, p_firma, p_firma_escrita);
  end if;
  select * into h from public.herramientas where id = a.herramienta_id for update;

  update public.asignaciones_herramienta set devuelta_en = now(), recibida_por = auth.uid(), estado_devolucion = p_estado,
    nota_devolucion = v_nota, version = a.version where id = a.id;
  update public.herramientas set estado = case p_estado when 'ok' then 'disponible' when 'no_devuelta' then 'extraviada'
    else 'en_reparacion' end::public.estado_herramienta, version = h.version where id = h.id returning * into h;
  if p_estado = 'no_devuelta' then
    perform privado.movimiento_herramienta(h, a.id, 'devolucion', a.tecnico_id, null, null, false, v_nota, null);
  else
    perform privado.movimiento_herramienta(h, a.id, 'devolucion', a.tecnico_id, trim(p_nombre), p_firma, p_firma_escrita, v_nota, null);
  end if;
  perform privado.emitir_evento('herramienta.devuelta', 'herramientas', h.id, h.empresa_id,
    jsonb_build_object('tecnico_id', a.tecnico_id, 'estado', p_estado, 'asignacion_id', a.id));
  return h.estado;
end;
$$;

-- Extender el plazo de un préstamo (queda en el historial).
create or replace function public.extender_prestamo(p_asignacion uuid, p_vence timestamptz, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  a public.asignaciones_herramienta;
  h public.herramientas;
begin
  select * into a from public.asignaciones_herramienta where id = p_asignacion for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', a.empresa_id) then
    raise exception 'No tenés permiso para extender préstamos.' using errcode = '42501';
  end if;
  if a.devuelta_en is not null or a.modalidad <> 'prestamo' then
    raise exception 'Solo se extiende un préstamo abierto.' using errcode = '22023';
  end if;
  if p_vence is null or p_vence <= now() or p_vence <= a.devolucion_prevista_en or p_vence > now() + interval '366 days' then
    raise exception 'Elegí una fecha posterior a la actual.' using errcode = '22023';
  end if;
  update public.asignaciones_herramienta set devolucion_prevista_en = p_vence, avisado_vence_en = null, avisado_vencido_en = null,
    version = a.version where id = a.id;
  select * into h from public.herramientas where id = a.herramienta_id;
  perform privado.movimiento_herramienta(h, a.id, 'extension', a.tecnico_id, null, null, false, p_motivo, p_vence);
  perform privado.notificar(h.empresa_id, a.tecnico_id, 'herramienta.entregada', 'Préstamo extendido: ' || h.nombre,
    'Devolvela antes del ' || to_char(p_vence at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY HH24:MI') || '.',
    '/admin/herramientas/' || h.id, 'herramientas', h.id);
end;
$$;

-- Estado de una herramienta que nadie tiene: a reparar, reparada, de baja, extraviada o encontrada.
create or replace function public.cambiar_estado_herramienta(
  p_herramienta uuid, p_estado public.estado_herramienta, p_comentario text, p_version integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  h public.herramientas;
begin
  select * into h from public.herramientas where id = p_herramienta for update;
  if not found or not privado.tiene_permiso('herramientas.administrar', h.empresa_id) then
    raise exception 'No tenés permiso para cambiar herramientas.' using errcode = '42501';
  end if;
  if h.version <> p_version then
    raise exception 'El registro fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if h.estado in ('asignada', 'prestada') then
    raise exception 'Primero registrá la devolución.' using errcode = '22023';
  end if;
  if p_estado not in ('disponible', 'en_reparacion', 'baja', 'extraviada') or p_estado = h.estado then
    raise exception 'Elegí otro estado.' using errcode = '22023';
  end if;
  if p_estado <> 'disponible' and nullif(trim(coalesce(p_comentario, '')), '') is null then
    raise exception 'Contá el motivo.' using errcode = '22023';
  end if;
  update public.herramientas set estado = p_estado, version = h.version where id = h.id returning * into h;
  perform privado.movimiento_herramienta(h, null, 'estado', null, null, null, false, p_comentario, null);
end;
$$;

-- -------------------------------------------------------------------------------------
-- Avisos de préstamos: por vencer (24 h antes) y vencidos. Cada hora con pg_cron.
-- -------------------------------------------------------------------------------------
create or replace function privado.avisar_prestamos(p_ahora timestamptz default now())
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  r   record;
  v_n integer := 0;
  v_hasta text;
begin
  for r in
    select a.*, h.nombre, coalesce(nullif(u.nombre, ''), 'El técnico') as tecnico
    from public.asignaciones_herramienta a
    join public.herramientas h on h.id = a.herramienta_id
    join public.usuarios u on u.id = a.tecnico_id
    where a.devuelta_en is null and a.modalidad = 'prestamo'
      and ((a.avisado_vence_en is null and a.devolucion_prevista_en > p_ahora and a.devolucion_prevista_en <= p_ahora + interval '24 hours')
        or (a.avisado_vencido_en is null and a.devolucion_prevista_en <= p_ahora))
  loop
    v_hasta := to_char(r.devolucion_prevista_en at time zone 'America/Argentina/Buenos_Aires', 'DD/MM HH24:MI');
    if r.devolucion_prevista_en > p_ahora then
      perform privado.notificar(r.empresa_id, r.tecnico_id, 'herramienta.por_vencer', 'Devolvé pronto: ' || r.nombre,
        'El préstamo vence el ' || v_hasta || '.', '/admin/herramientas/' || r.herramienta_id, 'herramientas', r.herramienta_id);
      update public.asignaciones_herramienta set avisado_vence_en = p_ahora, version = r.version where id = r.id;
    else
      perform privado.notificar(r.empresa_id, r.tecnico_id, 'herramienta.vencida', 'Préstamo vencido: ' || r.nombre,
        'Venció el ' || v_hasta || '. Devolvela al pañol.', '/admin/herramientas/' || r.herramienta_id, 'herramientas', r.herramienta_id);
      perform privado.avisar_con_permiso('herramientas.administrar', r.empresa_id, null, 'herramienta.vencida_panol',
        'Préstamo vencido: ' || r.nombre, r.tecnico || ' la tenía que devolver el ' || v_hasta || '.',
        '/admin/herramientas/' || r.herramienta_id, 'herramientas', r.herramienta_id);
      update public.asignaciones_herramienta set avisado_vencido_en = p_ahora,
        avisado_vence_en = coalesce(avisado_vence_en, p_ahora), version = r.version where id = r.id;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-prestamos', '23 * * * *', 'select privado.avisar_prestamos()');
  end if;
end;
$$;

revoke all on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.entregar_herramienta(uuid, uuid, text, timestamptz, text, uuid, uuid, text, jsonb, boolean) to authenticated;
revoke all on function public.devolver_herramienta(uuid, public.estado_devolucion, text, text, jsonb, boolean) from public, anon;
grant execute on function public.devolver_herramienta(uuid, public.estado_devolucion, text, text, jsonb, boolean) to authenticated;
revoke all on function public.extender_prestamo(uuid, timestamptz, text) from public, anon;
grant execute on function public.extender_prestamo(uuid, timestamptz, text) to authenticated;
revoke all on function public.cambiar_estado_herramienta(uuid, public.estado_herramienta, text, integer) from public, anon;
grant execute on function public.cambiar_estado_herramienta(uuid, public.estado_herramienta, text, integer) to authenticated;
revoke all on function privado.avisar_prestamos(timestamptz) from public, anon, authenticated;
revoke all on function privado.movimiento_herramienta(public.herramientas, uuid, text, uuid, text, jsonb, boolean, text, timestamptz) from public, anon, authenticated;
revoke all on function privado.tuvo_herramienta(uuid) from public, anon;
grant execute on function privado.tuvo_herramienta(uuid) to authenticated;
