# ADR 170 – Tareas para tildar en los formularios

**Fecha:** 2026-12-29 · **Estado:** aceptada

## Contexto
El dueño pidió un tipo de campo "casilla de confirmación": parecido al checklist, pero que solo permita tildar cada tarea cuando se
hizo. El checklist (Bien / Mal / No aplica) evalúa el estado de algo; no sirve para confirmar tareas.

## Decisión
- Tipo nuevo `tareas_hechas`, visible como **Tareas para tildar**. Configuración `{ items: [{ id, texto }] }`; respuesta: lista de ids tildados.
- **Obligatoria** = todas tildadas para enviar. Opcional = se envía con pendientes y la respuesta muestra cuáles quedaron **Sin hacer**.
- Una tarea sin tildar no cuenta como falla ("Con fallas" sigue siendo de mediciones y checklists) y no se usa en condiciones.
- Tipo aparte, sin tocar `checklist`: los formularios y respuestas que ya existen no cambian.

## Consecuencias
- Panel, app y base conocen el tipo (migración `20261229000800`). Una app sin actualizar no muestra la pregunta.
