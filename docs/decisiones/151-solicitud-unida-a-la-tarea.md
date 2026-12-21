# ADR 151 – La solicitud pedida desde una tarea propia queda unida a la tarea

**Fecha:** 2026-12-21 · **Estado:** aceptada · **Completa:** ADR 150.

Pedido del dueño (21/12), después del ADR 150: "que la solicitud quede unida a la tarea".

## Decisión
- **Base:** `solicitudes.tarea_id` (referencia a `tareas_diarias`; si el técnico borra la tarea, la solicitud sigue,
  sin tarea). `crear_solicitud_de_tarea(empresa, tarea, categoría, urgente, motivo, renglones)` controla que la tarea
  sea de quien pide y de la empresa ("Esa tarea no es tuya.") y crea el pedido igual que `crear_solicitud()`.
- **`informe_diario()`:** cada solicitud trae `tarea_id` y el texto de la tarea; las pedidas desde una tarea de ese
  día salen en ese día aunque se hayan pedido al día siguiente (una tarea de ayer se puede corregir hoy).
- **App:** **Pedir materiales** dentro de la tarea primero la guarda (si falta algo, avisa como **Guardar tarea**) y
  abre el pedido con el aviso "El pedido queda unido a tu tarea del informe diario.". Ya no se escribe el motivo solo:
  la tarea va unida. En el informe, la tarea muestra **Pedidos: SOL 9 (5 m Burlete de goma)** y cada solicitud
  **De la tarea: …**.
- **Panel:** en el informe del técnico, la tarea muestra **Pedidos:** con el código (abre la solicitud) y la
  solicitud **De la tarea:**. En la ficha de la solicitud, el dato **De la tarea** (fecha y texto) abre el informe de
  ese día.

## Consecuencias
- Migración `20261222000300_solicitud_de_tarea.sql`; prueba pgTAP 090.
- Si la solicitud se pidió desde la OT sigue unida a la OT (`ot_id`); una solicitud no va unida a las dos cosas.
