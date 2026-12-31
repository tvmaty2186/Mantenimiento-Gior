-- Índices de relaciones (ADR 196).
-- De las 127 relaciones sin índice propio, solo estas se buscan de verdad en tablas que crecen todos los días
-- (medido con años de datos simulados). Las demás no se agregan: cada índice hace más lento cada guardado.

-- Saldo y disponible de un artículo: saldo_stock() y stock_disponible() buscan sin la empresa,
-- así que stock_mov_saldo_idx no les sirve.
create index if not exists stock_mov_articulo_idx on public.stock_movimientos (articulo_id, deposito_id) include (cantidad);

-- Materiales de una OT, en su pantalla.
create index if not exists stock_mov_ot_idx on public.stock_movimientos (ot_id) where ot_id is not null;

-- Pedidos hechos para una OT, al cerrarla desde la app.
create index if not exists solicitudes_ot_idx on public.solicitudes (ot_id) where ot_id is not null;

-- «Mis pedidos» de la app: lo que pidió una persona, lo más nuevo primero.
create index if not exists solicitudes_solicitante_idx on public.solicitudes (solicitante_id, numero desc);

-- Lo reservado para un renglón de un pedido.
create index if not exists stock_reservas_item_idx on public.stock_reservas (item_id) where liberada_en is null;

-- Materiales usados por un técnico, en su informe diario.
create index if not exists cierres_ot_tecnico_idx on public.cierres_ot (tecnico_id, creado_en desc);
