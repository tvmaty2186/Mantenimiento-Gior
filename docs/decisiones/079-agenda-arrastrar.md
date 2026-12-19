# ADR 079 – Pasar una OT a otro día arrastrándola en la agenda

**Fecha:** 2026-12-13 · **Estado:** aceptada; ampliada por ADR 127 (almanaque, mover sin fecha y desde el celular)

## Contexto
Para reprogramar una OT había que abrirla, editar la fecha y volver a la agenda. Con decenas de OT por semana,
el coordinador necesita moverlas en la misma vista.

## Decisión
- En la grilla de coordinación (`/admin/agenda`, pantalla ancha), quien puede editar OT (`ordenes.crear`) arrastra
  una OT y la suelta en otro día. Se usa arrastrar y soltar nativo del navegador (`Arrastre.tsx`), sin librerías.
- La acción `moverEnAgenda` (`app/admin/agenda/acciones.ts`) lee la OT, corre la fecha programada y el vencimiento
  los mismos días (conserva la hora; Argentina no tiene horario de verano) y guarda con `guardarOrden`, que revisa
  permiso por local, versión y que la OT no esté validada ni cancelada.
- Solo cambia el día: soltarla en la fila de otro técnico no la reasigna (evita reasignaciones por error).
- Sin migraciones.

## Consecuencias
- (+) Reprogramar es un gesto; el cambio queda en el historial de la OT como cualquier edición.
- (−) Arrastrar no existe en el celular ni con teclado: ahí se sigue editando la fecha desde la OT.
- Pruebas: `e2e/agenda.spec.ts` ("el coordinador arrastra una OT a otro día y la vuelve a su lugar").
