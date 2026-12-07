-- Confirmación de lectura de avisos (ADR 066).
-- · Cada aviso leído deja una constancia inmutable con la hora del servidor y desde dónde se leyó
--   (app o panel), para que nadie pueda decir "no lo vi".
-- · Un aviso leído no se puede volver a marcar como no leído ni cambiar su hora de lectura.

create table public.notificacion_lecturas (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null references public.empresas (id),
  notificacion_id  uuid not null unique references public.notificaciones (id),
  usuario_id       uuid not null references public.usuarios (id),
  origen           text not null check (origen in ('app', 'panel')),
  leida_en         timestamptz not null default now()
);
create index notificacion_lecturas_empresa_idx on public.notificacion_lecturas (empresa_id, leida_en desc);

-- La hora de lectura la pone el servidor; una vez leída queda fija.
create or replace function privado.validar_notificacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.empresa_id, new.usuario_id, new.tipo, new.titulo, new.cuerpo, new.enlace, new.entidad, new.entidad_id)
     is distinct from (old.empresa_id, old.usuario_id, old.tipo, old.titulo, old.cuerpo, old.enlace, old.entidad, old.entidad_id) then
    raise exception 'Una notificación no se puede modificar.' using errcode = '42501';
  end if;
  if old.leida_en is not null then
    if new.leida_en is distinct from old.leida_en then
      raise exception 'Un aviso leído no se puede desmarcar.' using errcode = '42501';
    end if;
  elsif new.leida_en is not null then
    new.leida_en := now();
  end if;
  return new;
end;
$$;

-- Constancia de lectura (la escribe solo el servidor).
create or replace function privado.registrar_lectura_notificacion()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_origen text := coalesce(nullif(current_setting('gior.origen_lectura', true), ''), 'panel');
begin
  if old.leida_en is null and new.leida_en is not null then
    insert into public.notificacion_lecturas (empresa_id, notificacion_id, usuario_id, origen, leida_en)
    values (new.empresa_id, new.id, new.usuario_id,
            case when v_origen in ('app', 'panel') then v_origen else 'panel' end, new.leida_en);
  end if;
  return null;
end;
$$;

create trigger registrar_lectura after update of leida_en on public.notificaciones
  for each row execute function privado.registrar_lectura_notificacion();

-- Confirmar la lectura de un aviso propio. Devuelve la hora registrada (la misma si ya estaba leído).
create or replace function public.confirmar_lectura_notificacion(p_id uuid, p_origen text default 'app')
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  v_aviso public.notificaciones;
begin
  select * into v_aviso from public.notificaciones
   where id = p_id and usuario_id = auth.uid() and privado.es_miembro(empresa_id);
  if not found then
    raise exception 'No encontramos el aviso.' using errcode = 'P0002';
  end if;
  if v_aviso.leida_en is not null then
    return v_aviso.leida_en;
  end if;
  perform set_config('gior.origen_lectura', case when p_origen = 'app' then 'app' else 'panel' end, true);
  update public.notificaciones set leida_en = now() where id = p_id returning leida_en into v_aviso.leida_en;
  perform set_config('gior.origen_lectura', '', true);
  return v_aviso.leida_en;
end;
$$;

create trigger inmutable before update or delete on public.notificacion_lecturas
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.notificacion_lecturas
  for each row execute function privado.auditar();

alter table public.notificacion_lecturas enable row level security;

-- Cada uno ve sus constancias; quien ve la auditoría de la empresa ve todas.
create policy notificacion_lecturas_ver on public.notificacion_lecturas for select to authenticated
  using ((usuario_id = auth.uid() and privado.es_miembro(empresa_id))
      or privado.tiene_permiso('auditoria.ver', empresa_id));

revoke all on public.notificacion_lecturas from anon, authenticated;
grant select on public.notificacion_lecturas to authenticated;

revoke all on function public.confirmar_lectura_notificacion(uuid, text) from public, anon;
grant execute on function public.confirmar_lectura_notificacion(uuid, text) to authenticated;
