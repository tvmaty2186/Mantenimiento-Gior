-- =====================================================================================
-- Configuración de avisos por persona y nuevos avisos (ADR 030)
-- · Cada persona elige qué avisos recibe (preferencias_avisos). Sin elección vale el valor por defecto:
--   activo, salvo los de "mi local" para quien ve toda la empresa (los puede activar, ej. gerencia).
-- · Catálogo de tipos: packages/shared/src/avisos.ts.
-- · Técnicos: sus OTs (asignada, urgente, devuelta, cancelada) y sus entregas.
-- · Encargados: su ticket (estado, mensajes) y lo que pasa en su local (urgencias, OTs nuevas, técnico asignado,
--   OT empezada / pausada / terminada).
-- · Gestión: ticket nuevo, urgencias, OT terminada para validar.
-- · Pañol / administración: entrega recibida, stock bajo el mínimo, documentos por vencer.
-- Nunca se avisa a quien hizo la acción.
-- =====================================================================================

-- El encargado sigue las OTs de sus locales (para ver lo que le avisamos): plantilla y roles copiados de ella.
insert into public.rol_permisos (rol_id, permiso_codigo, alcance)
select r.id, 'ordenes.ver', 'locales_asignados'
from public.roles r
where r.nombre = 'Encargado de local'
  and not exists (select 1 from public.rol_permisos rp where rp.rol_id = r.id and rp.permiso_codigo = 'ordenes.ver');

create table public.preferencias_avisos (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  usuario_id      uuid not null references public.usuarios (id),
  tipo            text not null check (tipo ~ '^[a-z_]+\.[a-z_]+$' and length(tipo) <= 60),
  activo          boolean not null,
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid,
  unique (empresa_id, usuario_id, tipo)
);
create trigger antes_de_guardar before insert or update on public.preferencias_avisos for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.preferencias_avisos for each row execute function privado.auditar();
alter table public.preferencias_avisos enable row level security;
-- Son de cada persona: solo las propias y en una empresa de la que es miembro.
create policy preferencias_avisos_propias on public.preferencias_avisos for all to authenticated
  using (usuario_id = auth.uid() and privado.es_miembro(empresa_id))
  with check (usuario_id = auth.uid() and privado.es_miembro(empresa_id));
revoke all on public.preferencias_avisos from anon, authenticated;
grant select, delete on public.preferencias_avisos to authenticated;
grant insert (empresa_id, usuario_id, tipo, activo) on public.preferencias_avisos to authenticated;
grant update (activo) on public.preferencias_avisos to authenticated;

-- Guarda varias elecciones de una vez: {"ot.asignada": true, "local.ot_nueva": false}.
create or replace function public.guardar_preferencias_avisos(p_empresa uuid, p_valores jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_tipo  text;
  v_valor jsonb;
begin
  if jsonb_typeof(p_valores) <> 'object' then
    raise exception 'Formato inválido.' using errcode = '22023';
  end if;
  for v_tipo, v_valor in select * from jsonb_each(p_valores) loop
    if jsonb_typeof(v_valor) <> 'boolean' then
      raise exception 'Formato inválido.' using errcode = '22023';
    end if;
    insert into public.preferencias_avisos (empresa_id, usuario_id, tipo, activo)
    values (p_empresa, auth.uid(), v_tipo, v_valor::boolean)
    on conflict (empresa_id, usuario_id, tipo) do update set activo = excluded.activo
      where public.preferencias_avisos.activo is distinct from excluded.activo;
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- Enviar respetando la elección de la persona.
-- -------------------------------------------------------------------------------------
create or replace function privado.elige_aviso(p_empresa uuid, p_usuario uuid, p_tipo text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select pa.activo from public.preferencias_avisos pa
  where pa.empresa_id = p_empresa and pa.usuario_id = p_usuario and pa.tipo = p_tipo;
$$;

create or replace function privado.notificar(
  p_empresa uuid, p_usuario uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text,
  p_entidad text default null, p_entidad_id uuid default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_usuario is null or privado.elige_aviso(p_empresa, p_usuario, p_tipo) is false then
    return;
  end if;
  insert into public.notificaciones (empresa_id, usuario_id, tipo, titulo, cuerpo, enlace, entidad, entidad_id)
  values (p_empresa, p_usuario, p_tipo, left(p_titulo, 80), left(p_cuerpo, 300), p_enlace, p_entidad, p_entidad_id);
  -- El envío push lo hace un proceso aparte leyendo los eventos (bandeja de salida).
  perform privado.emitir_evento('notificacion.creada', 'notificaciones', null, p_empresa,
    jsonb_build_object('usuario_id', p_usuario, 'tipo', p_tipo, 'titulo', left(p_titulo, 80)));
end;
$$;

-- Aviso a quien gestiona un tema (permiso con alcance empresa o el local a cargo), menos a quien hizo la acción.
create or replace function privado.avisar_con_permiso(
  p_permiso text, p_empresa uuid, p_local uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text,
  p_entidad text, p_entidad_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_u uuid;
begin
  for v_u in select privado.usuarios_con_permiso(p_permiso, p_empresa, p_local) loop
    if v_u is distinct from auth.uid() then
      perform privado.notificar(p_empresa, v_u, p_tipo, p_titulo, p_cuerpo, p_enlace, p_entidad, p_entidad_id);
    end if;
  end loop;
end;
$$;

-- Aviso de "mi local": a quien tiene ese local a cargo y, si lo activó, a quien ve toda la empresa.
create or replace function privado.avisar_local(
  p_permiso text, p_empresa uuid, p_local uuid, p_tipo text, p_titulo text, p_cuerpo text, p_enlace text,
  p_entidad text, p_entidad_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select distinct m.usuario_id, rp.alcance
    from public.membresias m
    join public.usuarios u      on u.id = m.usuario_id and u.activo
    join public.roles ro        on ro.id = m.rol_id and ro.activo
    join public.rol_permisos rp on rp.rol_id = ro.id and rp.permiso_codigo = p_permiso
    where m.empresa_id = p_empresa and m.activo
      and m.usuario_id is distinct from auth.uid()
      and (rp.alcance = 'empresa'
           or (rp.alcance = 'locales_asignados' and exists (
                 select 1 from public.membresia_locales ml where ml.membresia_id = m.id and ml.local_id = p_local)))
  loop
    if r.alcance = 'locales_asignados' or privado.elige_aviso(p_empresa, r.usuario_id, p_tipo) is true then
      perform privado.notificar(p_empresa, r.usuario_id, p_tipo, p_titulo, p_cuerpo, p_enlace, p_entidad, p_entidad_id);
    end if;
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- OTs: nueva o urgencia en el local, técnico asignado, cambios de estado.
-- -------------------------------------------------------------------------------------
create or replace function privado.avisos_ot_creada()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loc text;
  v_cod text := 'OT-' || lpad(new.numero::text, 6, '0');
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if new.atencion = 'inmediata' then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.urgencia',
      'Urgencia en ' || coalesce(v_loc, 'tu local') || ': ' || v_cod, new.titulo,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  else
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_nueva',
      'OT nueva en ' || coalesce(v_loc, 'tu local') || ': ' || v_cod, new.titulo,
      '/admin/ordenes/' || new.id, 'ordenes_trabajo', new.id);
  end if;
  return null;
end;
$$;
create trigger avisos_creada after insert on public.ordenes_trabajo for each row execute function privado.avisos_ot_creada();

create or replace function privado.avisos_ot_tecnico()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ot  public.ordenes_trabajo;
  v_loc text;
  v_tec text;
begin
  select * into v_ot from public.ordenes_trabajo where id = new.ot_id;
  select nombre into v_loc from public.locales where id = v_ot.local_id;
  select coalesce(nullif(nombre, ''), 'Un técnico') into v_tec from public.usuarios where id = new.usuario_id;
  perform privado.avisar_local('ordenes.ver', v_ot.empresa_id, v_ot.local_id, 'local.tecnico',
    v_tec || ' va a ' || coalesce(v_loc, 'tu local') || ' (OT-' || lpad(v_ot.numero::text, 6, '0') || ')',
    v_ot.titulo, '/admin/ordenes/' || v_ot.id, 'ordenes_trabajo', v_ot.id);
  return null;
end;
$$;
create trigger avisos_tecnico after insert on public.ot_tecnicos for each row execute function privado.avisos_ot_tecnico();

create or replace function privado.avisos_ot_estado()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loc text;
  v_cod text := 'OT-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/ordenes/' || new.id;
  v_u   uuid;
begin
  if new.estado is not distinct from old.estado then
    return null;
  end if;
  select nombre into v_loc from public.locales where id = new.local_id;
  if new.estado in ('en_curso', 'pausada', 'finalizada') then
    perform privado.avisar_local('ordenes.ver', new.empresa_id, new.local_id, 'local.ot_estado',
      v_cod || ' en ' || coalesce(v_loc, 'tu local') || ': '
        || case new.estado when 'en_curso' then 'empezó' when 'pausada' then 'en pausa' else 'terminada' end,
      new.titulo, v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado = 'finalizada' then
    perform privado.avisar_con_permiso('ordenes.validar', new.empresa_id, new.local_id, 'ot.finalizada',
      'Para validar: ' || v_cod, new.titulo || ' · ' || coalesce(v_loc, ''), v_enl, 'ordenes_trabajo', new.id);
  end if;
  if new.estado in ('devuelta', 'cancelada') then
    for v_u in select t.usuario_id from public.ot_tecnicos t where t.ot_id = new.id loop
      if v_u is distinct from auth.uid() then
        perform privado.notificar(new.empresa_id, v_u, 'ot.' || new.estado::text,
          case new.estado when 'devuelta' then 'Te devolvieron la ' || v_cod else 'Se canceló la ' || v_cod end,
          new.titulo || ' · ' || coalesce(v_loc, ''), v_enl, 'ordenes_trabajo', new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$$;
create trigger avisos_estado after update of estado on public.ordenes_trabajo for each row execute function privado.avisos_ot_estado();

-- -------------------------------------------------------------------------------------
-- Tickets: nuevo (a quien gestiona), cambio de estado y mensajes (a quien lo pidió).
-- -------------------------------------------------------------------------------------
create or replace function privado.avisos_ticket()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_loc text;
  v_cod text := 'TK-' || lpad(new.numero::text, 6, '0');
  v_enl text := '/admin/tickets/' || new.id;
begin
  select nombre into v_loc from public.locales where id = new.local_id;
  if tg_op = 'INSERT' then
    perform privado.avisar_con_permiso('tickets.gestionar', new.empresa_id, new.local_id, 'ticket.nuevo',
      case when new.atencion = 'inmediata' then 'Ticket urgente: ' else 'Ticket nuevo: ' end || v_cod || ' en ' || coalesce(v_loc, ''),
      new.titulo, v_enl, 'tickets', new.id);
  elsif new.estado is distinct from old.estado and new.creado_por is distinct from auth.uid() then
    perform privado.notificar(new.empresa_id, new.creado_por, 'ticket.estado',
      'Tu ' || v_cod || ': ' || case new.estado
        when 'abierto' then 'abierto' when 'en_revision' then 'en revisión' when 'convertido_en_ot' then 'con OT'
        when 'resuelto' then 'resuelto' when 'cerrado' then 'cerrado' when 'rechazado' then 'rechazado'
        else 'unido a otro' end,
      new.titulo, v_enl, 'tickets', new.id);
  end if;
  return null;
end;
$$;
create trigger avisos_alta after insert on public.tickets for each row execute function privado.avisos_ticket();
create trigger avisos_estado after update of estado on public.tickets for each row execute function privado.avisos_ticket();

create or replace function privado.avisos_ticket_mensaje()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t   public.tickets;
  v_cod text;
begin
  if new.autor_tipo <> 'usuario' then
    return null;
  end if;
  select * into v_t from public.tickets where id = new.ticket_id;
  v_cod := 'TK-' || lpad(v_t.numero::text, 6, '0');
  if new.autor_id is distinct from v_t.creado_por then
    perform privado.notificar(v_t.empresa_id, v_t.creado_por, 'ticket.mensaje', 'Te respondieron en ' || v_cod,
      left(new.texto, 300), '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  else
    perform privado.avisar_con_permiso('tickets.gestionar', v_t.empresa_id, v_t.local_id, 'ticket.mensaje',
      'Mensaje nuevo en ' || v_cod, left(new.texto, 300), '/admin/tickets/' || v_t.id, 'tickets', v_t.id);
  end if;
  return null;
end;
$$;
create trigger avisos after insert on public.ticket_mensajes for each row execute function privado.avisos_ticket_mensaje();

-- -------------------------------------------------------------------------------------
-- Pañol: entrega recibida y stock bajo el mínimo.
-- -------------------------------------------------------------------------------------
create or replace function privado.avisos_entrega_recibida()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tec text;
begin
  if new.estado = 'entregada' and old.estado <> 'entregada' and new.creado_por is distinct from auth.uid() then
    select coalesce(nullif(nombre, ''), 'El técnico') into v_tec from public.usuarios where id = new.tecnico_id;
    perform privado.notificar(new.empresa_id, new.creado_por, 'entrega.recibida',
      v_tec || ' recibió la entrega ' || new.numero, null,
      '/admin/entregas/' || new.id, 'entregas_programadas', new.id);
  end if;
  return null;
end;
$$;
create trigger avisos_recibida after update of estado on public.entregas_programadas
  for each row execute function privado.avisos_entrega_recibida();

create or replace function privado.avisos_stock_minimo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_a     public.articulos;
  v_total numeric;
begin
  if new.cantidad >= 0 then
    return null;
  end if;
  select * into v_a from public.articulos where id = new.articulo_id;
  if v_a.stock_minimo <= 0 then
    return null;
  end if;
  select coalesce(sum(cantidad), 0) into v_total from public.stock_movimientos
  where empresa_id = new.empresa_id and articulo_id = new.articulo_id;
  -- Solo al cruzar el mínimo (no en cada egreso posterior).
  if v_total < v_a.stock_minimo and v_total - new.cantidad >= v_a.stock_minimo then
    perform privado.avisar_con_permiso('stock.mover', new.empresa_id, null, 'stock.bajo_minimo',
      'Bajo el mínimo: ' || v_a.nombre,
      'Quedan ' || trim(to_char(v_total, 'FM9999999990.##')) || ' ' || v_a.unidad
        || ' (mínimo ' || trim(to_char(v_a.stock_minimo, 'FM9999999990.##')) || ').',
      '/admin/stock', 'articulos', v_a.id);
  end if;
  return null;
end;
$$;
create trigger avisos_minimo after insert on public.stock_movimientos for each row execute function privado.avisos_stock_minimo();

-- -------------------------------------------------------------------------------------
-- Documentos: aviso diario al llegar a los días de aviso y el día que vence.
-- -------------------------------------------------------------------------------------
create or replace function privado.avisar_vencimientos(p_dia date default (now() at time zone 'America/Argentina/Buenos_Aires')::date)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  d   public.documentos;
  v_n integer := 0;
  v_t text;
begin
  for d in
    select * from public.documentos
    where activo and vence_en is not null and (vence_en - aviso_dias = p_dia or vence_en = p_dia)
  loop
    v_t := case when d.vence_en = p_dia then 'Vence hoy: ' else 'Por vencer: ' end || d.nombre;
    perform privado.avisar_con_permiso('documentos.administrar', d.empresa_id, d.local_id, 'documento.vence', v_t,
      'Vence el ' || to_char(d.vence_en, 'DD/MM/YYYY') || '.', '/admin/documentos/' || d.id, 'documentos', d.id);
    if d.local_id is not null then
      perform privado.avisar_local('documentos.ver', d.empresa_id, d.local_id, 'documento.vence', v_t,
        'Vence el ' || to_char(d.vence_en, 'DD/MM/YYYY') || '.', '/admin/documentos/' || d.id, 'documentos', d.id);
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-vencimientos', '17 11 * * *', 'select privado.avisar_vencimientos()');
  end if;
end;
$$;

revoke all on function public.guardar_preferencias_avisos(uuid, jsonb) from public, anon;
grant execute on function public.guardar_preferencias_avisos(uuid, jsonb) to authenticated;
revoke all on function privado.elige_aviso(uuid, uuid, text) from public, anon, authenticated;
revoke all on function privado.notificar(uuid, uuid, text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function privado.avisar_con_permiso(text, uuid, uuid, text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function privado.avisar_local(text, uuid, uuid, text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function privado.avisar_vencimientos(date) from public, anon, authenticated;
