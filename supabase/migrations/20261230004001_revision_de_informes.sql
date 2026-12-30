-- =====================================================================================
-- ADR 183 – "Marcar revisado" en el informe diario del técnico (auditoría de diseño, hallazgo 14).
--
-- Antes el coordinador leía el informe y no quedaba rastro. Ahora lo da por revisado, con un comentario opcional.
--   · public.revisiones_informe: una por técnico y día. Es una evidencia: solo se inserta (no se cambia ni se borra).
--   · La ve quien ve el informe del técnico; la marca quien ve informes de otros (empresa o técnicos a cargo),
--     nunca el propio técnico sobre su informe.
-- =====================================================================================

create table public.revisiones_informe (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas (id),
  tecnico_id  uuid not null references public.usuarios (id),
  fecha       date not null,
  comentario  text check (comentario is null or char_length(btrim(comentario)) between 1 and 500),
  creado_en   timestamptz not null default now(),
  creado_por  uuid not null default auth.uid() references public.usuarios (id),
  constraint revisiones_informe_unica unique (empresa_id, tecnico_id, fecha)
);
create index revisiones_informe_fecha_idx on public.revisiones_informe (empresa_id, fecha);

-- El técnico tiene que ser de la empresa; el día no puede ser futuro.
create or replace function privado.validar_revision_informe()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.membresias m where m.usuario_id = new.tecnico_id and m.empresa_id = new.empresa_id) then
    raise exception 'El técnico no es de la empresa.' using errcode = '22023';
  end if;
  if new.fecha > privado.hoy_ar() then
    raise exception 'Ese día todavía no pasó.' using errcode = '22023';
  end if;
  new.comentario := nullif(btrim(new.comentario), '');
  return new;
end;
$$;
create trigger validar before insert on public.revisiones_informe
  for each row execute function privado.validar_revision_informe();
create trigger inmutable before update or delete on public.revisiones_informe
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert on public.revisiones_informe
  for each row execute function privado.auditar();

alter table public.revisiones_informe enable row level security;

create policy revisiones_informe_ver on public.revisiones_informe for select to authenticated
  -- ADR 176: primero el conjunto de empresas donde ve todo (se calcula una vez); si no, lo de sus técnicos a cargo.
  using (empresa_id in (select privado.empresas_con('informe_diario.ver'))
         or privado.tiene_permiso('informe_diario.ver', empresa_id, null, tecnico_id));
create policy revisiones_informe_crear on public.revisiones_informe for insert to authenticated
  with check (creado_por = (select auth.uid())
              and tecnico_id <> (select auth.uid())
              and privado.tiene_permiso('informe_diario.ver', empresa_id, null, tecnico_id));

revoke all on public.revisiones_informe from anon;
revoke truncate, update, delete on public.revisiones_informe from authenticated;
grant select, insert on public.revisiones_informe to authenticated;
