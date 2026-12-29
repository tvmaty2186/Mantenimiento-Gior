-- Papeles de los vehículos en Documentos (ADR 174). Van solas: un valor nuevo no se puede usar en la misma migración.
alter type public.categoria_documento add value if not exists 'cedula_verde';
alter type public.categoria_documento add value if not exists 'cedula_azul';
alter type public.categoria_documento add value if not exists 'vtv';
alter type public.categoria_documento add value if not exists 'patente';
alter type public.categoria_documento add value if not exists 'titulo';
