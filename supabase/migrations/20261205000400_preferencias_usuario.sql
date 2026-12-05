-- =====================================================================================
-- Preferencias de pantalla de cada usuario (doc 11 §15): tablas, tema, vistas…
-- Solo el propio usuario lee y escribe sus preferencias.
-- =====================================================================================
create table public.preferencias_usuario (
  usuario_id     uuid not null references public.usuarios (id) on delete cascade,
  empresa_id     uuid references public.empresas (id) on delete cascade,  -- null = general
  clave          text not null check (clave ~ '^[a-z_]+(:[a-z0-9_]+)?$' and length(clave) <= 80),
  valor          jsonb not null default '{}'::jsonb check (pg_column_size(valor) <= 32768),
  version_esquema integer not null default 1,
  actualizado_en timestamptz not null default now()
);
-- Única por usuario + empresa (o general) + clave.
create unique index preferencias_usuario_uq
  on public.preferencias_usuario (usuario_id, coalesce(empresa_id, '00000000-0000-0000-0000-000000000000'::uuid), clave);

alter table public.preferencias_usuario enable row level security;

create policy preferencias_propias on public.preferencias_usuario for all to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid() and (empresa_id is null or privado.es_miembro(empresa_id)));

revoke all on public.preferencias_usuario from anon;

-- Guarda (crea o reemplaza) una preferencia del usuario actual.
create or replace function public.guardar_preferencia(p_clave text, p_valor jsonb, p_empresa uuid default null)
returns void
language sql
set search_path = ''
as $$
  insert into public.preferencias_usuario (usuario_id, empresa_id, clave, valor)
  values (auth.uid(), p_empresa, p_clave, p_valor)
  on conflict (usuario_id, coalesce(empresa_id, '00000000-0000-0000-0000-000000000000'::uuid), clave)
  do update set valor = excluded.valor, actualizado_en = now();
$$;
revoke all on function public.guardar_preferencia(text, jsonb, uuid) from public, anon;
grant execute on function public.guardar_preferencia(text, jsonb, uuid) to authenticated;
