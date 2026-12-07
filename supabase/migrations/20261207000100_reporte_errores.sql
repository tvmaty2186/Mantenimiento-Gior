-- =====================================================================================
-- Reporte de errores de todos los sistemas (ADR 064)
-- · errores_sistema (inmutable): cada error del panel, la app o el servidor, con versión, ruta y pila.
-- · errores_grupos: los iguales se juntan por huella (origen + mensaje sin números + primer renglón de la pila).
--   Estado nuevo / revisando / resuelto / ignorado y el número de issue de GitHub donde se sube para arreglarlo.
-- · Cualquiera reporta (también sin sesión: errores de la pantalla de ingreso) con reportar_error(), con tope para
--   que no se pueda llenar la base. Solo el superadministrador los ve y los cambia de estado.
-- · empresa_id es opcional: un error antes de entrar no tiene empresa (igual que auditoria y eventos).
-- =====================================================================================

create table public.errores_grupos (
  id              uuid primary key default gen_random_uuid(),
  huella          text not null unique check (huella ~ '^[0-9a-f]{32}$'),
  origen          text not null check (origen in ('panel', 'app', 'servidor')),
  mensaje         text not null check (length(mensaje) between 1 and 500),
  cantidad        integer not null default 0 check (cantidad >= 0),
  primera_vez     timestamptz not null default now(),
  ultima_vez      timestamptz not null default now(),
  ultima_version  text check (ultima_version is null or length(ultima_version) <= 60),
  estado          text not null default 'nuevo' check (estado in ('nuevo', 'revisando', 'resuelto', 'ignorado')),
  issue_numero    integer check (issue_numero is null or issue_numero > 0),
  nota            text check (nota is null or length(nota) <= 500),
  version         integer not null default 1,
  creado_en       timestamptz not null default now(),
  creado_por      uuid,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid
);
create index errores_grupos_estado_idx on public.errores_grupos (estado, ultima_vez desc);

create table public.errores_sistema (
  id          uuid primary key default gen_random_uuid(),
  grupo_id    uuid not null references public.errores_grupos (id),
  empresa_id  uuid references public.empresas (id),
  usuario_id  uuid references public.usuarios (id),
  origen      text not null check (origen in ('panel', 'app', 'servidor')),
  mensaje     text not null check (length(mensaje) between 1 and 500),
  pila        text check (pila is null or length(pila) <= 8000),
  ruta        text check (ruta is null or length(ruta) <= 300),
  version_sis text check (version_sis is null or length(version_sis) <= 60),
  dispositivo text check (dispositivo is null or length(dispositivo) <= 200),
  ocurrido_en timestamptz not null default now(),
  creado_en   timestamptz not null default now()
);
create index errores_sistema_grupo_idx on public.errores_sistema (grupo_id, creado_en desc);
create index errores_sistema_fecha_idx on public.errores_sistema (creado_en);

create trigger antes_de_guardar before insert or update on public.errores_grupos for each row execute function privado.antes_de_guardar();
create trigger auditar after insert or update or delete on public.errores_grupos for each row execute function privado.auditar();
-- Inmutable: solo la limpieza de los de más de 90 días puede borrar (como las posiciones del GPS, ADR 047).
create or replace function privado.errores_solo_purga()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('gior.purga_errores', true) = 'si'
     and old.creado_en < now() - interval '90 days' then
    return old;
  end if;
  raise exception 'Los registros de % no se pueden modificar ni eliminar.', tg_table_name using errcode = '42501';
end;
$$;
create trigger inmutable before update or delete on public.errores_sistema for each row execute function privado.errores_solo_purga();

alter table public.errores_grupos enable row level security;
alter table public.errores_sistema enable row level security;
create policy errores_grupos_super on public.errores_grupos for select to authenticated using (privado.es_superadmin());
create policy errores_grupos_super_editar on public.errores_grupos for update to authenticated
  using (privado.es_superadmin()) with check (privado.es_superadmin());
create policy errores_sistema_super on public.errores_sistema for select to authenticated using (privado.es_superadmin());
revoke all on public.errores_grupos, public.errores_sistema from anon, authenticated;
grant select on public.errores_grupos, public.errores_sistema to authenticated;
grant update (estado, issue_numero, nota, version) on public.errores_grupos to authenticated;

-- Huella: mismo origen, mismo mensaje (sin números ni ids) y mismo primer renglón útil de la pila.
create or replace function privado.huella_error(p_origen text, p_mensaje text, p_pila text)
returns text
language sql immutable
set search_path = ''
as $$
  select md5(p_origen || '|' ||
    regexp_replace(regexp_replace(lower(p_mensaje), '[0-9a-f]{8}-[0-9a-f-]{27}', '#', 'g'), '[0-9]+', '#', 'g') || '|' ||
    coalesce(regexp_replace((select l from regexp_split_to_table(coalesce(p_pila, ''), E'\n') as l
                              where l ~ '\S' and l !~* '^\s*(error|typeerror|referenceerror)' limit 1), '[0-9]+', '#', 'g'), ''));
$$;

create or replace function public.reportar_error(
  p_origen      text,
  p_mensaje     text,
  p_pila        text default null,
  p_ruta        text default null,
  p_version     text default null,
  p_dispositivo text default null,
  p_empresa     uuid default null,
  p_ocurrido_en timestamptz default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_mensaje text := left(nullif(trim(coalesce(p_mensaje, '')), ''), 500);
  v_huella  text;
  v_grupo   uuid;
  v_empresa uuid;
begin
  if p_origen is null or p_origen not in ('panel', 'app', 'servidor') or v_mensaje is null then
    return;  -- Un reporte mal armado no debe romper nada.
  end if;
  v_huella := privado.huella_error(p_origen, v_mensaje, p_pila);
  insert into public.errores_grupos (huella, origen, mensaje, cantidad, ultima_version)
  values (v_huella, p_origen, v_mensaje, 1, left(p_version, 60))
  on conflict (huella) do update
    set cantidad = public.errores_grupos.cantidad + 1, ultima_vez = now(),
        ultima_version = coalesce(left(excluded.ultima_version, 60), public.errores_grupos.ultima_version),
        -- Si volvió a pasar algo que se dio por resuelto, se reabre.
        estado = case when public.errores_grupos.estado = 'resuelto' then 'nuevo' else public.errores_grupos.estado end,
        version = public.errores_grupos.version
  returning id into v_grupo;
  -- Tope: si llegan demasiados (todos, de esta persona o de este mismo error), solo se cuentan en el grupo.
  if (select count(*) from public.errores_sistema where creado_en > now() - interval '1 minute') >= 300
     or (auth.uid() is not null and (select count(*) from public.errores_sistema
                                      where usuario_id = auth.uid() and creado_en > now() - interval '1 minute') >= 30)
     or (select count(*) from public.errores_sistema where grupo_id = v_grupo and creado_en > now() - interval '1 hour') >= 50 then
    return;
  end if;
  -- La empresa solo si la persona es parte (no se puede ensuciar otra).
  if p_empresa is not null and auth.uid() is not null and exists (
       select 1 from public.membresias m where m.usuario_id = auth.uid() and m.empresa_id = p_empresa) then
    v_empresa := p_empresa;
  end if;
  insert into public.errores_sistema (grupo_id, empresa_id, usuario_id, origen, mensaje, pila, ruta, version_sis, dispositivo, ocurrido_en)
  values (v_grupo, v_empresa, auth.uid(), p_origen, v_mensaje, left(p_pila, 8000), left(p_ruta, 300), left(p_version, 60),
          left(p_dispositivo, 200),
          case when p_ocurrido_en between now() - interval '7 days' and now() + interval '5 minutes' then p_ocurrido_en else now() end);
end;
$$;

-- Lo viejo se borra: los errores sueltos a los 90 días (el grupo queda con su cantidad).
create or replace function privado.purgar_errores()
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  perform set_config('gior.purga_errores', 'si', true);
  delete from public.errores_sistema where creado_en < now() - interval '90 days';
  get diagnostics v_n = row_count;
  perform set_config('gior.purga_errores', '', true);
  return v_n;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gior-purgar-errores', '29 6 * * *', 'select privado.purgar_errores()');
  end if;
end;
$$;

revoke all on function public.reportar_error(text, text, text, text, text, text, uuid, timestamptz) from public;
grant execute on function public.reportar_error(text, text, text, text, text, text, uuid, timestamptz) to anon, authenticated;
revoke all on function privado.huella_error(text, text, text) from public, anon, authenticated;
revoke all on function privado.purgar_errores() from public, anon, authenticated;
revoke all on function privado.errores_solo_purga() from public, anon, authenticated;
