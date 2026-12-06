begin;
\ir ../helpers/comunes.psql
select plan(2);

-- ADR 050: los reportes filtran por fecha de creación.
select has_index('public', 'ordenes_trabajo', 'ordenes_trabajo_empresa_creado_idx', 'OTs: índice por empresa y fecha de creación');
select has_index('public', 'tickets', 'tickets_empresa_creado_idx', 'Tickets: índice por empresa y fecha de creación');

select * from finish();
rollback;
