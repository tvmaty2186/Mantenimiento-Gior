# ADR 017 – Tickets de locales con especialidad, hilo y OT

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Los encargados de local tienen que poder avisar una falla eligiendo la especialidad que necesitan
(plomería, refrigeración, electricidad…) y seguir el caso. Administración revisa, deriva y lo convierte
en una OT. Doc 07 §2 define los estados.

## Decisión
- `tickets`: local, equipo (opcional, del mismo local), **especialidad** (`area_gestion_id`, opcional: si el
  encargado no sabe, la elige administración), qué pasa, descripción, urgencia (mismas cuatro que la prioridad
  de OT), estado, OT, ticket al que se unió y motivo. Número correlativo por empresa (`TK-000001`).
- Estados: `abierto → en_revision → convertido_en_ot → resuelto → cerrado`, con `rechazado` (motivo) y
  `unido` (a otro ticket) desde abierto o en revisión, y **reabrir** (resuelto → en revisión, con motivo,
  hasta 7 días). Todo cambio pasa por `cambiar_estado_ticket()`; la OT se crea con `convertir_ticket_en_ot()`,
  que copia local, equipo, especialidad y urgencia y marca la OT con `origen = 'ticket'` y `ticket_id`.
- **El ticket sigue a su OT** con un trigger sobre `ordenes_trabajo`: OT validada → ticket resuelto;
  OT cancelada → ticket vuelve a revisión. No se tocó la migración de OT ya publicada.
- `ticket_mensajes`: hilo **inmutable** entre el local y administración. Los cambios de estado se escriben
  como mensajes del sistema (`autor_tipo = 'sistema'`), así el encargado ve la historia en un solo lugar.
  Ya acepta `agente_ia` para la fase 8.
- Permisos (ya existían): `tickets.ver` [empresa, locales, propio], `tickets.crear` [empresa, locales],
  `tickets.gestionar` [empresa, locales]. El encargado ve los tickets de sus locales y los que creó.
  Administración clasifica (especialidad, urgencia, textos) con UPDATE de columnas permitidas.
- Panel: `/admin/tickets` (tabla), `/admin/tickets/nuevo` (también desde la ficha del equipo, con el equipo
  ya elegido: sirve al escanear el QR) y la ficha con datos, acciones y conversación.
  El portal del encargado es el mismo panel con su menú reducido; la PWA propia llega con la app móvil.

## Consecuencias
- Un ticket unido o rechazado queda cerrado al hilo (no se escribe más); se puede crear otro.
- Fotos y video del ticket quedan para cuando esté Storage (necesita la cuenta de Supabase).
- Las notificaciones de cada cambio salen de los eventos `ticket.creado` y `ticket.estado_cambiado`.
