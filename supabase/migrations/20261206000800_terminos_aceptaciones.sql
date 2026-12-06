-- ADR 054: aceptación de términos y condiciones de la app de técnicos (fecha y hora del servidor, versión).
-- Evidencia inmutable: solo INSERT (regla 4).
create table public.terminos_aceptaciones (
  id           uuid primary key default gen_random_uuid(),
  empresa_id   uuid not null references public.empresas (id),
  usuario_id   uuid not null default auth.uid() references public.usuarios (id),
  version      text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  plataforma   text not null check (plataforma in ('android', 'ios', 'web')),
  dispositivo  text check (dispositivo is null or length(dispositivo) <= 200),
  aceptado_en  timestamptz not null default now(),
  unique (empresa_id, usuario_id, version)
);
create index terminos_aceptaciones_usuario_idx on public.terminos_aceptaciones (usuario_id, empresa_id);

alter table public.terminos_aceptaciones enable row level security;

-- La hora es siempre la del servidor y la persona, la que inició sesión.
create or replace function privado.antes_de_aceptar_terminos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.aceptado_en := now();
  new.usuario_id := auth.uid();
  return new;
end;
$$;

create trigger antes_de_aceptar before insert on public.terminos_aceptaciones
  for each row execute function privado.antes_de_aceptar_terminos();
create trigger inmutable before update or delete on public.terminos_aceptaciones
  for each row execute function privado.impedir_cambios();
create trigger auditar after insert or update or delete on public.terminos_aceptaciones
  for each row execute function privado.auditar();

-- Cada uno acepta y ve lo suyo, solo en empresas donde está; quien ve usuarios ve las de su empresa.
create policy terminos_aceptar on public.terminos_aceptaciones for insert to authenticated
  with check (usuario_id = auth.uid() and privado.es_miembro(empresa_id));
create policy terminos_ver on public.terminos_aceptaciones for select to authenticated
  using ((usuario_id = auth.uid() and privado.es_miembro(empresa_id))
      or privado.tiene_permiso('usuarios.ver', empresa_id));

revoke all on public.terminos_aceptaciones from anon, authenticated;
grant select on public.terminos_aceptaciones to authenticated;
grant insert (empresa_id, version, plataforma, dispositivo) on public.terminos_aceptaciones to authenticated;
