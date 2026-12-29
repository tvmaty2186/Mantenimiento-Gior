# ADR 172 – Sin "Pasar a otro sector" en la ficha del pedido

**Fecha:** 2026-12-29 · **Estado:** aceptada · **Cambia:** ADR 096 y ADR 143

## Contexto
Pedido del dueño: sacar el cambio de sector de la ficha y dejar **Pedir por mail**. Con la ADR 169, lo que hacía falta (mandar a
comprar y volver) ya está en los botones **A compras** y **Llegó**.

## Decisión
- Se quita el formulario (Sector, Comentario, Pasar a otro sector) y su código del panel.
- **Pedir por mail** pasa a ser una sección propia, para quien resuelve pedidos.
- Los sectores siguen: cada tipo de pedido va al suyo y sus integrantes reciben los avisos.
- `public.derivar_solicitud()` queda en la base sin uso desde el panel: no molesta y evita una migración.
