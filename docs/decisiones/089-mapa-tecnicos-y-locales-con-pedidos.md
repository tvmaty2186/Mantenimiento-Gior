# ADR 089 – Mapa de seguimiento: técnicos arriba, filtros y locales con pedidos

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño: "los técnicos se tienen que ver arriba de los
locales, tengo que tener filtros y ver los locales que están pidiendo asistencia o tareas programadas").

## Contexto
En **Seguimiento GPS** los técnicos (círculos) quedaban tapados por las marcas de los locales, no había filtros y no
se veía qué locales necesitaban a alguien.

## Decisión
- **Técnicos arriba:** los técnicos y su recorrido van en una capa propia del mapa (`tecnicos`, z-index 640), encima
  de los lugares (600) y debajo de las etiquetas (650).
- **Avisos por local** (`apps/web/src/lib/avisos.ts`, con pruebas):
  - **Pide asistencia** = tickets abiertos o en revisión + OT **inmediatas** sin terminar.
  - **Tareas programadas** = OT **programadas** sin terminar (nueva, asignada, en curso, pausada, devuelta), incluidas
    las preventivas.
  - Un ticket que ya es OT se cuenta una sola vez (como OT). Solo cuenta lo que la persona puede ver (`tickets.ver`,
    `ordenes.ver`).
- En el mapa: círculo rojo **!n** arriba a la derecha del local (pide asistencia) y cuadrado azul **n** abajo (tareas).
  Forma + posición + texto, no solo color (doc 11). Los locales con avisos quedan encima de los demás.
- **Filtros** (formulario GET, se pueden guardar como enlace): Qué locales (todos / piden asistencia / tareas
  programadas / cualquiera de los dos), Marca, Localidad, Especialidad y Técnico. Con "Qué locales" o Especialidad,
  se ocultan oficinas, talleres y pañoles. **Quitar filtros** vuelve a todo.
- Tabla **Locales que piden atención** debajo: local (enlace a su ficha), marca, localidad y las dos cantidades,
  ordenada por pedidos de asistencia. Muestra también los locales sin ubicación (para cargarla).

## Consecuencias
- No hay datos nuevos en la base ni en el `Repositorio`: se usan `tickets()` y `ordenes()`.
- Pruebas: `lib/avisos.test.ts`, `e2e/seguimiento.spec.ts` (capa de técnicos, avisos y filtros) y diseño.
