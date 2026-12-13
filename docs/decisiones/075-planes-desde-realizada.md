# ADR 075 – Planes preventivos: la próxima fecha desde el día en que se hizo

**Fecha:** 2026-12-13 · **Estado:** propuesta (en la rama `epp-reposicion`, cambia la base; la aplica el dueño)

## Contexto
RF-PRV-04 pide elegir si la próxima fecha de un plan se cuenta desde la programada o desde la realizada. Hasta
ahora (ADR 020) todas seguían un calendario fijo desde la primera fecha. Para un service trimestral que se hizo
un mes tarde, el calendario fijo pone el siguiente apenas dos meses después.

## Decisión
- Columna `planes_mantenimiento.desde_realizada` (por defecto no). En el panel: casilla "Contar desde que se hizo".
- Con la casilla, el plan tiene **una sola OT abierta a la vez** (nueva, asignada, en curso, pausada o devuelta).
- La próxima fecha (`privado.proxima_realizada`): el día de la OT abierta; si no hay, frecuencia × cada después
  del día en que se finalizó la última (o del día programado, si se canceló); sin OT, la primera fecha. Nunca antes de hoy.
- Al finalizar o cancelar una OT de estos planes, el disparador `plan_desde_realizada` llama a la generación: si la
  próxima cae dentro de la anticipación, la OT sale en el momento; si no, la crea la tarea diaria.
- La creación de la OT se separó en `privado.crear_ot_plan` y la usan los dos modos.
- Cambiar el modo cuenta como cambio de regla (vuelve a contar, como cambiar la frecuencia).
- La misma cuenta está en `proximaRealizada` (`packages/shared/src/planes.ts`) para la demo.
- Migración `20261213000300_planes_desde_realizada.sql`; prueba `supabase/tests/database/045_planes_desde_realizada.sql`.

## Consecuencias
- (+) Los services que dependen del uso (filtros, aceite) no se amontonan cuando se atrasan.
- (−) El calendario anual muestra estos planes como estimación desde la próxima fecha.
- (−) Si una OT finalizada se devuelve después de que salió la siguiente, quedan dos abiertas hasta que se cierre una.
