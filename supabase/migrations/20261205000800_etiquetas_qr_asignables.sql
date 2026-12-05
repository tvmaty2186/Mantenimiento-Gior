-- =====================================================================================
-- Etiquetas QR asignables (ADR 015).
-- Además del QR al azar que genera el sistema, se puede asignar a un equipo una etiqueta YA impresa
-- (rollos comprados al por mayor con numeración o códigos). Cada cambio queda en equipo_etiquetas (inmutable).
-- Regla de lectura del código: igual a packages/shared/src/etiquetas.ts.
-- =====================================================================================

create or replace function privado.normalizar_codigo_qr(p text)
returns text
language plpgsql immutable
set search_path = ''
as $$
declare
  t text := btrim(coalesce(p, ''));
  m text[];
begin
  m := regexp_match(t, '/e/([^/?#[:space:]]+)/?([?#].*)?$');
  if m is not null then
    t := m[1];
  end if;
  if t ~ '^[A-Za-z0-9._-]{3,64}$' then
    return t;
  end if;
  return null;
end;
$$;

create table public.equipo_etiquetas (
  id              uuid primary key default gen_random_uuid(),
  empresa_id      uuid not null references public.empresas (id),
  equipo_id       uuid not null references public.equipos (id),
  codigo_anterior text not null,
  codigo_nuevo    text not null,
  creado_en       timestamptz not null default now(),
  creado_por      uuid
);
create index equipo_etiquetas_equipo_idx on public.equipo_etiquetas (equipo_id, creado_en);

-- El código QR sigue sin poder cambiarse con un UPDATE común; solo dentro de asignar_qr_equipo().
create or replace function privado.validar_equipo()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.empresa_id is distinct from old.empresa_id then
    raise exception 'Un equipo no puede cambiar de empresa.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.locales l where l.id = new.local_id and l.empresa_id = new.empresa_id) then
    raise exception 'El local no pertenece a la empresa del equipo.' using errcode = '23514', hint = 'local_otra_empresa';
  end if;
  if new.area_gestion_id is not null and not exists (
       select 1 from public.areas_gestion a where a.id = new.area_gestion_id and a.empresa_id = new.empresa_id) then
    raise exception 'El área no pertenece a la empresa del equipo.' using errcode = '23514', hint = 'area_otra_empresa';
  end if;

  if tg_op = 'INSERT' then
    new.codigo_qr := replace(gen_random_uuid()::text, '-', '');
    if new.codigo is null or trim(new.codigo) = '' then
      new.codigo := 'EQ-' || lpad(privado.siguiente_numero(new.empresa_id, 'equipo')::text, 6, '0');
    end if;
  else
    if coalesce(current_setting('app.asignar_qr', true), '') <> 'si' then
      new.codigo_qr := old.codigo_qr;
    end if;
    if new.local_id is distinct from old.local_id then
      if not privado.tiene_permiso('equipos.trasladar', new.empresa_id) then
        raise exception 'No tenés permiso para trasladar equipos entre locales.' using errcode = '42501';
      end if;
      insert into public.equipo_traslados (empresa_id, equipo_id, local_origen_id, local_destino_id, motivo, creado_por)
      values (new.empresa_id, new.id, old.local_id, new.local_id,
              nullif(current_setting('app.motivo_traslado', true), ''), auth.uid());
      perform privado.emitir_evento('equipo.trasladado', 'equipos', new.id, new.empresa_id,
        jsonb_build_object('desde', old.local_id, 'hacia', new.local_id));
    end if;
  end if;
  return new;
end;
$$;

-- Asigna una etiqueta ya impresa (p_codigo) o genera una nueva al azar (p_codigo = null).
-- Devuelve la nueva versión del equipo.
create or replace function public.asignar_qr_equipo(p_equipo uuid, p_codigo text, p_version integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_eq     public.equipos;
  v_codigo text;
begin
  select * into v_eq from public.equipos where id = p_equipo for update;
  if v_eq.id is null or not privado.tiene_permiso('equipos.editar', v_eq.empresa_id, v_eq.local_id) then
    raise exception 'No tenés permiso para cambiar la etiqueta de este equipo.' using errcode = '42501';
  end if;
  if v_eq.version <> p_version then
    raise exception 'El equipo fue modificado por otra persona. Volvé a cargarlo.' using errcode = '40001', hint = 'conflicto_version';
  end if;
  if p_codigo is null then
    v_codigo := replace(gen_random_uuid()::text, '-', '');
  else
    v_codigo := privado.normalizar_codigo_qr(p_codigo);
    if v_codigo is null then
      raise exception 'El código de la etiqueta no es válido: usá de 3 a 64 letras, números, punto, guion o guion bajo.'
        using errcode = '22023';
    end if;
  end if;
  if v_codigo = v_eq.codigo_qr then
    raise exception 'El equipo ya tiene esa etiqueta.' using errcode = '22023';
  end if;
  if exists (select 1 from public.equipos e where e.codigo_qr = v_codigo) then
    raise exception 'Esa etiqueta ya está en uso en otro equipo. Usá otra.' using errcode = '22023', hint = 'qr_en_uso';
  end if;

  perform set_config('app.asignar_qr', 'si', true);
  update public.equipos set codigo_qr = v_codigo, version = p_version where id = p_equipo;
  perform set_config('app.asignar_qr', '', true);

  insert into public.equipo_etiquetas (empresa_id, equipo_id, codigo_anterior, codigo_nuevo, creado_por)
    values (v_eq.empresa_id, p_equipo, v_eq.codigo_qr, v_codigo, auth.uid());
  perform privado.emitir_evento('equipo.etiqueta_asignada', 'equipos', p_equipo, v_eq.empresa_id,
    jsonb_build_object('preimpresa', p_codigo is not null));
  return p_version + 1;
end;
$$;

create trigger auditar after insert on public.equipo_etiquetas for each row execute function privado.auditar();
create trigger inmutable before update or delete on public.equipo_etiquetas for each row execute function privado.impedir_cambios();

alter table public.equipo_etiquetas enable row level security;
create policy equipo_etiquetas_ver on public.equipo_etiquetas for select to authenticated
  using (privado.tiene_permiso('equipos.ver', empresa_id,
           (select e.local_id from public.equipos e where e.id = equipo_id)));

revoke all on public.equipo_etiquetas from anon;
revoke insert, update, delete, truncate on public.equipo_etiquetas from authenticated;
revoke all on function public.asignar_qr_equipo(uuid, text, integer) from public, anon;
grant execute on function public.asignar_qr_equipo(uuid, text, integer) to authenticated;
revoke all on function privado.normalizar_codigo_qr(text) from public, anon;
