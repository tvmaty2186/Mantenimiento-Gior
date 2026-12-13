# ADR 073 – OT correctiva desde las fallas de un formulario

**Fecha:** 2026-12-13 · **Estado:** aceptada (pendiente del plan, fase 4: "no conformidades que generan OT correctiva")

## Contexto
Los formularios marcan **Con fallas** cuando una medición sale de rango o un ítem del checklist queda en "Mal"
(RF-FRM-10). Hasta ahora había que crear la OT correctiva a mano y copiar qué falló.

## Decisión
- En las respuestas enviadas con fallas (`/admin/ordenes/<id>/formularios/<fid>`), quien tiene `ordenes.crear`
  ve **Crear OT correctiva**.
- Abre **Nueva OT** con `?desde=<ot>&formulario=<fid>`: mismo local, el equipo si la OT tenía uno solo, prioridad Alta,
  título "Corregir: <primer campo con falla> [y N más]" y descripción con cada falla (en checklists, solo los ítems
  "Mal") y la OT de origen. La persona revisa y toca **Crear OT**; nada se crea solo.
- Lógica pura en `src/lib/correctiva.ts`. Sin migraciones ni datos nuevos: la OT de origen queda nombrada en la descripción.

## Consecuencias
- (+) Una falla encontrada en un preventivo se convierte en trabajo en dos toques.
- (−) No hay vínculo guardado entre las dos OT (solo el texto). Si hace falta, se agrega una columna `ot_origen_id`.
- (−) No se crea automáticamente: queda a criterio del coordinador.
- Pruebas: `src/lib/correctiva.test.ts`, `e2e/respuestas.spec.ts` y ruta en `e2e/diseno.spec.ts`.
