# ADR 117 – Tablero por local e indicadores de cada técnico

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "Dentro del tablero quiero un submenú de tablero por
local, para poder ver todos los KPI de cada local. Y en técnicos, un submenú con los KPI de cada técnico").

## Contexto
El Tablero (ADR 021) muestra la empresa entera y Reportes (ADR 049) arma tablas por local y por técnico solo con lo
creado en un período. Faltaba ver, para un local o un técnico, cómo está hoy y qué tiene pendiente, sin armar un reporte.

## Decisión
- **Submenú** (pestañas como enlaces, `componentes/indicadores/Submenu.tsx`): Tablero › **General** / **Tablero por
  local**; Técnicos › **Lista** / **Indicadores de técnicos** (este, solo con `reportes.ver`).
- `/admin/tablero/locales`: tabla con una fila por local. `/admin/tablero/locales/[id]`: tablero del local con
  tarjetas, OT abiertas, tickets sin resolver, equipos parados y técnicos que trabajaron. Botón **Tablero del local** en
  la ficha del local.
- `/admin/tecnicos/indicadores` y `/admin/tecnicos/[id]/indicadores`: lo mismo por técnico, con sus locales. Botón
  **Indicadores** en la ficha del técnico y **KPI de técnicos** en el menú Personal.
- Dos miradas en cada pantalla: **hoy** (abiertas, vencidas, para validar, tickets abiertos, equipos fuera de servicio
  o con falla, última recorrida / última OT terminada) y **período** (lo creado entre Desde y Hasta, mismo cálculo que
  Reportes; más recorridas, a tiempo, correctivas y preventivas). Cálculo en `apps/web/src/lib/indicadores.ts`.
- Permisos: `reportes.ver` (y `tecnicos.ver`/`tecnicos.administrar` para técnicos). Los datos salen de lo que el usuario
  ya puede ver (RLS): el Supervisor regional ve solo sus locales. Sin migraciones.
- La lista de OT de cada OT suma el origen (para contar recorridas) y la lista de OT acepta `?local=` y `?tecnico=`
  para que las tarjetas abran la lista filtrada.

## Consecuencias
- (+) Cada local y cada técnico tiene su tablero a un toque, con lo pendiente enlazado.
- (−) Se calcula en el panel con todas las OT visibles: si crecen mucho, pasar a una función en la base.
- Pruebas: `apps/web/src/lib/indicadores.test.ts`, `apps/web/e2e/tablero.spec.ts`, pantallas en `diseno.spec.ts`.
