# ADR 020 – Planes preventivos con fechas calculadas

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Fase 4: los equipos necesitan tareas que se repiten (limpiar la campana cada mes, revisar el termotanque
cada 3 meses) y que las OT se creen solas, sin duplicados aunque la tarea corra dos veces.

## Decisión
- Tabla `planes_mantenimiento`: título, local, equipo (opcional, del mismo local), especialidad,
  formulario publicado, prioridad, **frecuencia × cada** (días, semanas, meses, trimestres, semestres, años),
  primera fecha, hora, anticipación (días antes en que se crea la OT) y margen (días hasta que vence).
- En vez de una regla RRULE completa usamos frecuencia × cada: cubre lo pedido y es fácil de entender en
  pantalla. Si hiciera falta "el primer lunes del mes", se agrega después.
- **La fecha n se calcula desde la primera fecha** (`privado.fecha_plan` en la base y `fechaPlan` en
  `@gior/shared`, con las mismas pruebas): un plan mensual del 31 cae el 28 en febrero y vuelve al 31 en marzo.
  `generadas` cuenta cuántas ocurrencias ya se pasaron; `proxima_fecha` se recalcula en el trigger.
- **Generación:** `privado.generar_ot_plan()` crea las OT cuya fecha cae entre hoy y hoy + anticipación,
  tipo preventiva, origen `plan`, con equipo y formulario. Índice único `(plan_id, programada_para)`: no hay
  duplicados. Si la próxima fecha quedó en el pasado (plan pausado o editado), **no** crea OT viejas: sigue
  desde hoy. Corre todos los días a las 6:05 (pg_cron, si el proyecto lo tiene) y a mano con
  "Generar OT ahora" (`public.generar_ot_preventivas`, requiere `planes.administrar`).
- Cambiar la primera fecha o la frecuencia vuelve a contar desde la primera fecha. `generadas` no se
  puede tocar desde afuera.
- Permisos existentes: `planes.ver` (empresa o locales) y `planes.administrar`.

## Consecuencias
- La agenda muestra las OT preventivas en "Sin asignar" hasta que alguien las asigna.
- Pendiente: técnico sugerido por plan, varios equipos por plan, calendario anual y cumplimiento.
