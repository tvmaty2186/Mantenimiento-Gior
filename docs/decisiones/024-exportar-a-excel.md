# ADR 024 – Exportar listados a Excel

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Fase 7 pide exportar a Excel/PDF. La coordinación arma informes y presupuestos en planillas, y necesita
bajar las OT, tickets, documentos, planes y equipos sin copiar a mano.

## Decisión
- Una sola ruta del servidor: `/admin/exportar/<listado>` (ordenes, tickets, documentos, planes, equipos).
  Las columnas de cada listado están en `apps/web/src/lib/exportar.ts`.
- Pide el permiso **`reportes.exportar`** y además alguno de los permisos para ver ese listado.
  Los datos salen del mismo `Repositorio` con la sesión del usuario: **RLS limita el archivo a lo que esa
  persona puede ver**, igual que en pantalla.
- Archivo `.xlsx` con `write-excel-file` (ya usado para las plantillas de importación): primera fila en negrita y
  fija, anchos de columna, textos en español. Los días y las horas van como **fechas de Excel** (se pueden ordenar
  y filtrar), en hora de Argentina (UTC − 3, sin horario de verano).
- El botón "Exportar a Excel" aparece en cada listado solo si el usuario tiene `reportes.exportar`.

## Consecuencias
- Exporta todo el listado, no lo filtrado en pantalla (los filtros de la tabla viven en el navegador).
  Si hace falta, se pasan los filtros en la URL.
- PDF queda para los comprobantes (entregas, conformidades), con su propio ADR.
