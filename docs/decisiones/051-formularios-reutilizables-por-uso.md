# ADR 051 – Para qué se usa cada formulario y sugerencias

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Suma al ADR 013 y al 020.

## Contexto
El dueño quiere crear formularios una vez (para equipos, locales o rutinas) y reutilizarlos al crear tareas:
"aire de Belgrano", "freidora 1 de Palermo". Reutilizar ya se podía (OT y plan eligen formularios publicados),
pero con muchos formularios había que buscarlos a mano.

## Decisión
- `formularios.uso`: `general` (cualquier tarea o rutina), `equipo` o `local`. `formularios.tipos_equipo`
  (texto[], hasta 30): los tipos de equipo, tal como figuran en `equipos.tipo`. Solo con uso `equipo`.
- En la ficha del formulario se elige "Para qué se usa" y se tildan los tipos de los equipos ya cargados.
- Sugerencias (`lib/sugerencias-formularios.ts`, una sola regla para OT y plan):
  con equipos elegidos, los de uso `equipo` cuyo tipo coincide (sin mayúsculas ni espacios); sin equipos, los
  de uso `local`. Van primero ("Sugeridos") y el resto debajo ("Otros formularios"). No se tilda nada solo.
- Cambiar el uso no crea versión nueva ni pide publicar (no cambia las preguntas).

- **Dónde se usa** (ficha del formulario): planes que lo tienen y OTs sin terminar (hasta 200), con enlaces.
  `Repositorio.usosFormulario`. Así se sabe a quién afecta una versión nueva.
- Plan en muchos locales a la vez: ver ADR 052.

## Consecuencias
- Migración `20261206000700_formularios_uso.sql`; prueba `033_formularios_uso.sql`.
- Pruebas: `e2e/formularios-uso.spec.ts` y unitarias de la regla.
