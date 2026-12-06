# ADR 049 – Reportes de gerencia por local y por técnico

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño, gerente).

## Contexto
El gerente necesita ver, para un período, cómo anda cada local (70 y creciendo) y cada técnico (35), y llevarlo a
Excel o PDF. El tablero muestra el día a día; faltaba un resumen por fechas.

## Decisión
- Pantalla **Reportes** (`/admin/reportes`, permiso `reportes.ver`), con Desde y Hasta (por defecto, últimos 30 días).
- Cuenta las OTs y tickets **creados** en esas fechas; las OTs canceladas no cuentan.
- **Por local:** OTs creadas, correctivas, preventivas, terminadas, siguen abiertas, fuera de plazo, respuesta
  (horas de creada a empezada), solución (horas de creada a terminada), preventivas al día (%) y tickets.
- **Por técnico:** OTs asignadas, terminadas, siguen abiertas, fuera de plazo, horas de trabajo (de empezada a
  terminada) y locales atendidos.
- Se calcula en el servidor (`lib/reportes.ts`) con los mismos datos que ya ve el usuario (RLS manda): el encargado
  ve solo sus locales. Sin tablas ni migraciones nuevas.
- **Excel:** `/admin/reportes/excel` (permiso `reportes.exportar`), un archivo con dos hojas. **PDF:** botón
  Imprimir del navegador (la página se imprime limpia).

## Consecuencias
- `OrdenResumen` suma `iniciadaEn` y `finalizadaEn`.
- Pruebas: `e2e/reportes.spec.ts` y `/admin/reportes` en `e2e/diseno.spec.ts`.
- Con muchos miles de OTs por período convendrá calcularlo en la base (vista o función); por ahora alcanza.
