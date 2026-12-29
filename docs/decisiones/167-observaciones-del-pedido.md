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
- La app no cambia al pedir: un renglón sin `observaciones` sigue siendo válido.
- Migración `20261229000500`; prueba `104_observaciones_del_pedido.sql`.
