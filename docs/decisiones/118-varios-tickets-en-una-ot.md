# ADR 118 – Varios tickets del mismo local en una sola OT

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido de la dueña: "Unir varios tickets dentro de una OT, así el
coordinador puede juntar varios tickets para el mismo día o para el mismo local.").

## Contexto
Cada ticket se convertía en su propia OT (ADR 017). Una recorrida (ADR 114) deja muchos tickets chicos del mismo local
y mandar un técnico por cada uno no tiene sentido: el coordinador quiere una OT con todo lo que se hace en esa visita.

## Decisión
- `public.sumar_tickets_a_ot(p_tickets uuid[], p_ot uuid default null, p_titulo text default null)`:
  - Hasta 30 tickets, todos **del mismo local** y abiertos o en revisión. Permisos `tickets.gestionar` y
    `ordenes.crear` en el local.
  - Sin `p_ot`: crea una OT correctiva con la urgencia más alta, la especialidad si todos tienen la misma, atención
    inmediata si alguno la tiene, los equipos de los tickets y en la descripción la lista de tickets. Título:
    el que se escribe o "<primer ticket> y N más".
  - Con `p_ot`: la OT tiene que ser del mismo local y **no haber empezado** (nueva o asignada, igual que los equipos
    de la OT). Suma la lista a la descripción, sube la prioridad si hace falta y agrega los equipos.
  - Cada ticket queda **Con OT** (`tickets.ot_id`) y lo dice en su hilo ("Se creó la OT-…" / "Se sumó a la OT-…").
    `ordenes_trabajo.ticket_id` sigue siendo el primero (para el enlace "Ver ticket").
- `privado.ot_a_ticket` y `privado.equipo_reparado` siguen a **todos** los tickets de la OT: validada → todos
  resueltos (y los equipos de recorrida vuelven a operativo); cancelada → todos vuelven a revisión.
- Panel:
  - Ficha del ticket › **Crear OT**: **Sumar otros tickets del local** y **¿En qué OT?** (una nueva o una del local que
    no empezó). Con OT existente, el botón dice **Sumar a la OT** y no pide técnicos ni fecha (los tiene la OT).
  - Ficha de la OT: sección **Tickets de esta OT** (si tiene más de uno) y **Sumar tickets** mientras no empezó.
- "Para el mismo día" en locales distintos no es una OT (una OT es de un local): se asignan varias OTs al mismo técnico
  y día con la Agenda.

## Consecuencias
- (+) Una visita, una OT: el técnico ve todo lo que tiene que hacer en el local.
- (−) Todos los tickets se resuelven juntos al validar la OT; si uno queda pendiente, se crea otro ticket.
- Migración `20261219000500_tickets_en_una_ot.sql`. Pruebas: `supabase/tests/database/068_tickets_en_una_ot.sql`,
  `apps/web/e2e/tickets.spec.ts`.
