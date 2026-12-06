# ADR 050 – Listas grandes: de a 1000 filas e índices por fecha

**Fecha:** 2026-12-06 · **Estado:** aceptada.

## Contexto
Supabase devuelve como máximo **1000 filas por consulta** (`max_rows` de la API). Con 70 locales y 35 técnicos,
las OTs, los tickets y los equipos pasan ese número enseguida, y las listas y los reportes quedaban cortados sin
aviso (la OT 1001 no aparecía y los totales daban de menos).

## Decisión
- `apps/web/src/lib/datos/paginas.ts` – `todas(pedir, tope)`: pide de a 1000 con `range()` hasta traer todo
  (tope de seguridad 50.000). Cada consulta usa un orden único (si hace falta, se agrega `id`).
- Se usa en: locales (y su cuenta de equipos), equipos, OTs, tickets, artículos y stock, herramientas, entregas y
  posiciones del GPS (tope 5000).
- Los reportes (ADR 049) piden solo las OTs y tickets **creados en el período** (`creadasDesde/Hasta`,
  `creadosDesde/Hasta`), no todo.
- Migración `20261206000600_indices_reportes.sql`: índices `(empresa_id, creado_en)` en OTs y tickets.

## Consecuencias
- Pruebas unitarias del panel (`pnpm --filter @gior/web test`): paginado y cálculo del reporte.
- Prueba pgTAP `032_indices_reportes.sql`.
- Si una lista llega a decenas de miles de filas, el próximo paso es paginar en pantalla (buscar en la base).
