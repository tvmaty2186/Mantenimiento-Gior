# ADR 045 – Informe de trabajo de la OT (PDF)

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
Los clientes y los locales piden un comprobante del trabajo hecho: qué se hizo, quién, cuándo, las respuestas de
los formularios, las fotos y la conformidad firmada.

## Decisión
- Página **Informe de trabajo** (`/admin/ordenes/{id}/informe`), con el botón **Informe en PDF** en la ficha de la OT.
- Se arma en el servidor con los mismos datos que la ficha (mismos permisos: quien ve la OT, ve el informe).
- Para el PDF se usa el navegador: botón **Imprimir** → "Guardar como PDF". El menú y los botones no salen impresos.
  Así no se suma una librería de PDF ni un servicio aparte, y el informe se ve igual en pantalla y en papel.
- Contenido: logo y nombre de la empresa, fecha de emisión, código, título, estado, prioridad, local, tipo,
  especialidad, técnicos, fechas (creada, iniciada, finalizada, validada), descripción, equipos, formularios
  enviados con sus respuestas, fotos y archivos, la última conformidad (con firma y huella) y el historial de estados.
- No incluye los comentarios (algunos son internos).

## Consecuencias
- Sin cambios en la base.
- Si más adelante hace falta mandar el PDF solo (por mail automático), se generará en el servidor con el mismo contenido.
