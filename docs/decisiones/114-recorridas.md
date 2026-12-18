# ADR 114 – Recorridas de local: tareas y equipos fuera de servicio que se vuelven tickets

**Fecha:** 2026-12-18 · **Estado:** aceptada (pedido de la dueña: "La idea del campo donde figura tareas a programar
es que ese campo genere un ticket, que no sea solo texto, para que el coordinador pueda asignar ese ticket a algún
técnico… los equipos que no funcionen se deben poder seleccionar de la lista de equipos del local. Si no tiene un
equipo cargado, desde esa misma lista puede ir a cargar equipo.").

## Contexto
Un **supervisor** con técnicos a cargo recorre el local y mira albañilería, pintura, baños, cocina, mesas, sillas,
cables, temperatura y equipos. Lo que encuentra lo tiene que asignar un **coordinador** a un técnico. Con los tipos
de pregunta que había (texto, checklist…) lo relevado quedaba como texto suelto dentro de la respuesta y alguien
tenía que copiarlo a mano en tickets. Los equipos rotos se escribían a mano y no quedaban marcados.

## Decisión
- **Dos tipos de pregunta nuevos** en `@gior/shared/formularios.ts` (única fuente de reglas, ADR 013):
  - `tareas` ("Tareas a programar"): lista de tareas con *qué hay que hacer*, especialidad (área) y urgencia
    (`baja`/`media`/`alta`/`urgente`). Config `max` (1–50, 20 por omisión).
  - `equipos_local` ("Equipos del local"): equipos elegidos **de la lista del local de la OT**, cada uno con *qué le
    pasa* (opcional). Config `crear_tickets` y `marcar_fuera_de_servicio` (las dos encendidas por omisión).
- **Al enviar la respuesta** (`privado.procesar_relevamiento`, disparador en `respuestas_formulario`):
  - Un **ticket abierto por tarea** en el local de la OT, con especialidad y urgencia; el título es la tarea y la
    descripción dice de qué OT salió.
  - Por cada equipo: un **ticket "Fuera de servicio: <equipo>"** (urgencia alta, especialidad del equipo) y el
    equipo pasa a **Fuera de servicio** si estaba Operativo o Con falla. Un equipo que no es del local corta el envío.
  - Los tickets siguen el camino de siempre: avisos y despacho (ADR 029); el coordinador los asigna o los pasa a OT.
  - `tickets.respuesta_id` + `tickets.origen_item` con índice único: si la respuesta se devuelve y se reenvía, no se
    duplican tickets.
  - Cuando se **valida la OT** que salió de un ticket de equipo, el equipo vuelve a **Operativo**
    (`privado.equipo_reparado`).
- **Cómo empieza una recorrida** (las dos formas que eligió la dueña):
  1. Una OT o un plan preventivo con un formulario de uso **Local**, asignado al supervisor.
  2. **Nueva recorrida** (`/admin/recorridas/nueva`, permiso nuevo `recorridas.iniciar`): el supervisor elige local y
     formulario; `public.iniciar_recorrida` crea la OT a su nombre ya **En curso** (origen `recorrida`) y lo lleva a
     completarla. `public.formularios_recorrida` lista los formularios publicados de uso Local sin darle
     `formularios.ver`.
- **Rol Supervisor regional** (plantilla y copias): suma `recorridas.iniciar`, `ordenes.ejecutar` y `equipos.crear`,
  todos en sus locales asignados. Administrador: `recorridas.iniciar` en la empresa. El coordinador no hace recorridas
  (no ejecuta OT).
- **Cargar equipo** desde la misma pregunta en el panel: con `equipos.crear`, **Cargar equipo** (nombre y tipo de la
  lista, ADR 111) lo crea en el local y lo deja elegido. En la app se eligen de la lista; si falta uno, se carga desde
  el panel.
- El panel muestra **Tickets generados** en la OT y en el formulario enviado, con enlace a cada ticket.

## Consecuencias
- (+) Lo relevado llega como tickets listos para asignar; nada se copia a mano.
- (+) El estado del equipo refleja la recorrida y vuelve solo a Operativo al validar la reparación.
- (−) Quien tiene `ordenes.ejecutar` aparece en las listas de técnicos para asignar: el supervisor también.
- (−) En la app no se cargan equipos nuevos desde la pregunta (se hace en el panel).
- Migraciones `20261219000100_catalogo_permisos.sql` y `20261219000200_recorridas.sql`. Pruebas:
  `supabase/tests/database/065_recorridas.sql`, `packages/shared/test/formularios.test.ts`, `apps/web/e2e/recorridas.spec.ts`, `apps/web/e2e/diseno.spec.ts`.
