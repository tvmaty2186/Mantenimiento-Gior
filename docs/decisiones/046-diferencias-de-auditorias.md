# ADR 046 – Diferencias de una auditoría de herramientas

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
Con varias respuestas por auditoría (ADR 041), el pañol tenía que abrir una por una para saber qué faltaba.

## Decisión
- La pantalla de la auditoría suma la sección **Diferencias**: una tabla con técnico, herramienta, qué pasa y detalle.
- Cuenta como diferencia: técnico que no envió (una fila), herramienta sin completar, perdida, dañada o incompleta,
  prestada sin confirmar o que el otro técnico dice que no tiene, observada por el pañol (con su nota) y agregada
  por el técnico (no estaba en su lista).
- El cálculo está en `apps/web/src/lib/auditorias.ts` (igual para Supabase y demo), sobre las respuestas que el
  usuario puede ver (la base decide).

## Consecuencias
- Sin cambios en la base.
- Para exportar a Excel o PDF se puede usar el mismo cálculo más adelante.
