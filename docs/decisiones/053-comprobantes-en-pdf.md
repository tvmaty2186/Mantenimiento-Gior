# ADR 053 – Comprobante de entrega y ticket en PDF

**Fecha:** 2026-12-06 · **Estado:** aceptada. Sigue el camino del ADR 045 (informe de la OT).

## Contexto
Faltaba tener en papel o PDF lo que recibe un técnico (con su firma) y cada ticket, para mandarlo o archivarlo.

## Decisión
- **Comprobante de entrega** (`/admin/entregas/[id]/comprobante`): solo de entregas ya recibidas. Logo y nombre de
  la empresa, número, técnico, lugar, hora del servidor, quién entregó y quién recibió, artículos, firma y huella
  SHA-256 (la misma que guarda la base, ADR de entregas). Botón "Comprobante en PDF" en la ficha de la entrega.
- **Ticket en PDF** (`/admin/tickets/[id]/pdf`): datos, descripción, fotos, conversación y la última conformidad
  firmada de su OT. Botón "Ticket en PDF" en la ficha del ticket.
- Igual que el informe de la OT: el PDF lo arma el navegador (Imprimir › Guardar como PDF), sin librerías ni
  servidor de PDF. Lo ve quien ya ve la entrega o el ticket (mismos permisos y RLS).

## Consecuencias
- Sin migraciones. Pruebas: `e2e/comprobantes.spec.ts` y las dos rutas en `e2e/diseno.spec.ts`.
- Pendiente: comprobante de préstamo y devolución de herramientas.
