# ADR 070 – Calendario preventivo del año

**Fecha:** 2026-12-13 · **Estado:** aceptada (lista de faltantes revisada con el dueño)

## Contexto
La lista de Planes muestra solo la próxima fecha de cada plan. Para armar el presupuesto y repartir la carga del
año hacía falta ver qué preventivos tocan cada mes.

## Decisión
- Pantalla **Calendario preventivo** (`/admin/planes/calendario?anio=AAAA`), con el botón **Calendario del año**
  en Planes. Mismo permiso que Planes (`planes.ver` o `planes.administrar`).
- Una fila por plan activo con fechas en ese año (local, plan, equipo y frecuencia) y una columna por mes. En
  cada mes van los días; si son más de 3 (planes diarios o semanales), solo cuántos son. Abajo, el total del mes.
- Las fechas salen de `fechasDelAnio` en `packages/shared/src/planes.ts`, que usa `fechaPlan` (la misma regla
  que `privado.fecha_plan` en la base), así el calendario coincide con las OT que se generan.
- Navegación **Año anterior** / **Año siguiente**, hasta 10 años desde el actual.
- Sin migraciones.

## Consecuencias
- (+) Se ve el año entero de un vistazo y se puede exportar a mano o imprimir desde el navegador.
- (−) Muestra las fechas del plan, no si la OT de cada fecha se hizo (eso está en el plan y en Reportes).
- Pruebas: unitarias de `fechasDelAnio`, `e2e/planes.spec.ts` y ruta en `e2e/diseno.spec.ts`.
