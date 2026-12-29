# ADR 167 – Observaciones en cada renglón de una solicitud

**Fecha:** 2026-12-29 · **Estado:** aceptada (pedido del dueño: "que esté siempre habilitada, tanto para un artículo existente en la
lista como para uno agregado a mano").

## Decisión
- El campo se llama **Descripción u observaciones** y nunca se deshabilita. Es uno solo: sin artículo dice qué se pide (obligatorio);
  con artículo es una aclaración opcional.
- Se guarda aparte en `solicitud_items.observaciones` (hasta 120 letras). `descripcion` sigue siendo el nombre del artículo, que usan
  las entregas, el stock y los avisos.
- Se ve en Lo pedido, al preparar la entrega, en Pedidos para entregar, en el mail, en el PDF y en Mis pedidos de la app.

## Consecuencias
- Un renglón sin `observaciones` sigue siendo válido (versiones viejas de la app).
- Migración `20261229000500`; prueba `104_observaciones_del_pedido.sql`.

## Ampliación (29/12, pedido del dueño: "dejalos igual que este")
- **Nueva entrega** (panel) tiene el mismo campo único, siempre habilitado.
- **Pedir materiales** (app) suma **Observaciones** debajo de cada cosa, elegida de la lista o escrita.
- Lo aclarado al pedir pasa a la entrega armada desde la solicitud. El técnico lo ve antes de firmar y queda en la
  constancia: `items_entrega` lo incluye, así que las constancias nuevas lo firman; las viejas no cambian.
- Se guarda en `entregas_programadas_items.observaciones`. Migración `20261229000600`.
