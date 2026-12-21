# ADR 150 – Materiales usados y solicitudes en el informe diario; materiales y pedido en las tareas propias

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Amplía:** ADR 144 (informe diario) y ADR 149 (cierre de la OT).

Pedido del dueño (21/12): "en el informe diario abajo de todo debe haber una tabla de materiales usados y otra de
solicitudes, para saber qué se usó y qué se pidió cada día. Y en la tarea que genera el técnico cuando hace algo por su
cuenta, ahí también tiene que poder hacer una solicitud o cargar un material usado".

## Decisión
- **Tareas propias con materiales:** `tareas_diarias.materiales` (jsonb, lista de `{descripcion, unidad, cantidad}`,
  hasta 50; lo controla `privado.materiales_validos`, igual que `materialesValidos` de `@gior/shared`). En la app, el
  formulario de la tarea suma **Materiales usados** (Descripción, Cantidad, Unidad, **Agregar material**, **Quitar**).
  Como en la OT, por ahora no descuenta stock.
- **Pedir desde una tarea:** el formulario de la tarea tiene **Pedir materiales**, que abre el pedido de siempre con el
  **Motivo** ya escrito ("lugar: qué hizo"). No se agrega una columna nueva en `solicitudes`: la solicitud no queda
  unida a la tarea, pero aparece en la lista **Solicitudes** del día (es del técnico y de ese día).
- **`informe_diario()`** devuelve dos listas nuevas:
  - `materiales`: lo usado en las OT que el técnico cerró ese día (`cierres_ot` + `ot_materiales_usados`, ADR 149) y
    en sus tareas propias, con la OT o la tarea y el local, ordenado por hora.
  - `solicitudes`: las que pidió el técnico o se pidieron para él ese día, con número, estado, urgente, OT, motivo y un
    detalle ("5 m Burlete de goma, 2 u Cinta aisladora").
- **App y panel:** al final del informe (debajo de **Recorrido**) van **Materiales usados** y **Solicitudes**. En el
  panel, la tabla de materiales tiene Hora, Cantidad, Material y Dónde se usó (la OT abre la OT); cada solicitud abre
  su ficha. En **Otras tareas** se ven los materiales de cada tarea.

## Consecuencias
- Migración `20261222000200_informe_materiales_solicitudes.sql`; prueba pgTAP 089.
- Si más adelante el técnico tiene stock propio, lo usado en tareas y en OT se podrá descontar con el mismo dato.
- Para unir una solicitud a una tarea (no solo al día) haría falta `solicitudes.tarea_id`; no se hizo porque el dueño
  pidió verlo por día.
