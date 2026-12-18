# ADR 115 – Eliminar una recorrida sin terminar

**Fecha:** 2026-12-18 · **Estado:** aceptada (pedido de la dueña: "Una recorrida no finalizada puede ser eliminada
por quien la creó").

## Contexto
Con **Nueva recorrida** (ADR 114) el supervisor crea la OT él mismo. Si la empieza por error (otro local, otro
formulario) queda una OT en curso a su nombre que no puede cancelar: cancelar pide `ordenes.crear` y solo desde
Nueva o Asignada. Una OT no se puede borrar de verdad: su historial de estados es evidencia que solo se agrega
(regla 4 de CLAUDE.md) y la base no deja borrar una OT con historial.

## Decisión
- `public.eliminar_recorrida(ot, versión)` (migración `20261219000300_eliminar_recorrida.sql`): solo si la OT es de
  origen `recorrida`, la creó quien la elimina, está Nueva, Asignada, En curso o Pausada y **no tiene ningún
  formulario enviado** (si se envió, ya salieron tickets).
- "Eliminar" = la OT pasa a **Cancelada** con el motivo "Recorrida eliminada por quien la empezó.", se borra el
  borrador del formulario y se registra en el historial y en los eventos. No suma permiso nuevo.
- Panel: sección **Eliminar recorrida** al pie de la OT y del formulario, con confirmación ("Sí, eliminar" /
  "Volver"). Al terminar: "Eliminaste la recorrida: quedó cancelada.".
- En producción, el rol **Coordinador** de Gior suma `recorridas.iniciar`, `ordenes.ejecutar` y `equipos.crear`
  (empresa): sus tres coordinadores son también los supervisores que hacen recorridas (dato, no migración).

## Consecuencias
- (+) Un error al empezar se arregla sin pedirle a nadie.
- (−) La recorrida eliminada sigue en la lista de OT como Cancelada (el historial no se pierde).
- Pruebas: `supabase/tests/database/066_eliminar_recorrida.sql`, `apps/web/e2e/recorridas.spec.ts`.
