begin;
\ir ../helpers/comunes.psql
select plan(6);

-- Los índices de las relaciones que se buscan en tablas que crecen (ADR 196).
select has_index('public', 'stock_movimientos', 'stock_mov_articulo_idx', array['articulo_id', 'deposito_id', 'cantidad'], 'el saldo de un artículo');
select has_index('public', 'stock_movimientos', 'stock_mov_ot_idx', array['ot_id'], 'los materiales de una OT');
select has_index('public', 'solicitudes', 'solicitudes_ot_idx', array['ot_id'], 'los pedidos de una OT');
select has_index('public', 'solicitudes', 'solicitudes_solicitante_idx', 'los pedidos de una persona');
select has_index('public', 'stock_reservas', 'stock_reservas_item_idx', array['item_id'], 'lo reservado para un renglón');
select has_index('public', 'cierres_ot', 'cierres_ot_tecnico_idx', 'los cierres de un técnico');

select * from finish();
rollback;
