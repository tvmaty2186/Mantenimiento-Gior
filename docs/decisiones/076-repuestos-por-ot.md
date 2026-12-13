# ADR 076 – Repuestos usados en cada OT

**Fecha:** 2026-12-13 · **Estado:** aceptada (plan, fase 7: "repuestos por equipo/local")

## Contexto
El pañol ya registra egresos de stock, y la base ya tenía `stock_movimientos.ot_id` y el parámetro `p_ot`
de `public.mover_stock` (ADR del módulo de stock). Pero el panel nunca lo usaba: no se sabía en qué trabajo se
gastó cada repuesto ni cuánto consume cada local.

## Decisión
- Al registrar un **Egreso** aparece **Para la OT** (optativo): las OT abiertas de la empresa.
- En la ficha de la OT, sección **Repuestos usados** (con `stock.ver`): los egresos cargados a esa OT; con
  `stock.mover` y la OT sin cerrar, botón **Registrar repuesto** que abre el movimiento con la OT y el tipo Egreso
  elegidos y, al guardar, vuelve a la OT.
- En la ficha del artículo, cada movimiento muestra el número de OT con enlace.
- En **Reportes**, tabla **Repuestos usados por local** (con `stock.ver`): por local y artículo, cantidad y
  en cuántas OT, según la fecha del egreso.
- Datos: `Repositorio.movimientosStock` filtra por `otId` y trae `otNumero`; nuevo `repuestosUsados`. La suma
  está en `src/lib/datos/repuestos.ts` (la usan las dos implementaciones).
- **Sin migraciones**: la columna y el parámetro ya estaban publicados. Por eso va directo a la rama principal.

## Consecuencias
- (+) El coordinador ve qué se usó en cada trabajo y la gerencia cuánto consume cada local.
- (−) Los artículos no tienen costo: el reporte es en cantidades, no en pesos. Sumar costo pide una migración.
- (−) La app de técnicos todavía no carga repuestos; lo hace el pañol o el coordinador desde el panel.
- Pruebas: `src/lib/datos/repuestos.test.ts` y `e2e/stock.spec.ts` ("el repuesto usado queda en la OT y en los reportes").
