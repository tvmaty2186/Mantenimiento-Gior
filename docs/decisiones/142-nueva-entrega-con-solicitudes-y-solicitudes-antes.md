# ADR 142 – Nueva entrega muestra las solicitudes activas y Solicitudes va antes que Entregas

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Completa:** ADR 141.

Pedido del dueño (21/12): "en entrega, cuando selecciono nueva entrega, solo me figura la opción de entregar la
pintura y no la otra solicitud activa" y "en la pantalla de inicio, Solicitud debería ir antes que Entrega".
La lista de **Nueva entrega** era solo el catálogo de artículos (la pintura era un artículo, no una solicitud).

## Decisión
- **Nueva entrega** muestra arriba **Pedidos para entregar** (la misma tabla de Entregas, ADR 141) con la ayuda
  "Si es para una de estas solicitudes, tocá Entregar en su fila. Si no, cargala abajo." Abajo queda el formulario,
  con el título **Entregar algo sin solicitud** cuando hay pedidos.
- En Inicio y en el menú Materiales, **Solicitudes** va antes que **Entregas** (primero se pide, después se entrega).

## Consecuencias
- Sin cambios de base ni de app. e2e `entregas-parciales` e `inicio` actualizadas.
