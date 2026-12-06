-- ADR 050: índices para listas grandes y reportes por fechas (OTs y tickets creados en un período).
create index if not exists ordenes_trabajo_empresa_creado_idx on public.ordenes_trabajo (empresa_id, creado_en desc);
create index if not exists tickets_empresa_creado_idx on public.tickets (empresa_id, creado_en desc);
