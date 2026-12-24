# ADR 162 – Los historiales arrancan cerrados

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño).

## Contexto
Cada ficha mostraba su historial entero abierto. Alargaba la hoja y tapaba lo que hay que hacer.

## Decisión
- Todo historial de una ficha va en `HistorialPlegable` (panel) o `SeccionPlegable` (app): cerrado al entrar, se abre y se cierra
  tocando el título, que dice cuántos renglones tiene.
- **Nada importante queda escondido** (`resumen`): cerrado se ve por qué la OT está pausada, devuelta o cancelada, el último
  comentario de la solicitud y si a la herramienta le falta una firma.
- Siguen abiertos el **Historial de cambios** de Configuración (es una pantalla propia) y el historial del **informe de trabajo**
  (es un documento para imprimir). En Cuadrillas en vivo ya está detrás de su solapa.

## Consecuencias
- (+) Fichas más cortas. (−) Un toque más para ver los pasos.
- No se recuerda si estaba abierto: al volver a entrar está cerrado.
- Sin migración. Pruebas: `abrirHistorial` en `e2e/ayudas.ts`.
