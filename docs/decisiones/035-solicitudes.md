# ADR 035 – Solicitudes de ropa, EPP, herramientas, repuestos y compras

**Fecha:** 2026-12-05 · **Estado:** aceptada (primera versión de RF-SOL)

## Contexto
Los técnicos piden ropa, EPP, herramientas, repuestos e insumos; si no hay stock, compras lo consigue. Ya existían
stock (ADR 025) y entregas programadas con firma (ADR 027).

## Decisión
- Tablas `solicitudes`, `solicitud_items` (inmutable; guarda el nombre y la unidad del artículo, porque quien pide no
  ve el catálogo de stock) y `solicitud_historial` (inmutable). Número propio `SOL-000001` por empresa.
- Tipos fijos: Ropa de trabajo, EPP, Herramienta, Repuesto, Insumo, Compra. Cada renglón es un artículo del catálogo
  (`public.catalogo_solicitudes`) o texto libre, con cantidad y talle opcional.
- Circuito: **Nueva** → *Aprobar* (`solicitudes.aprobar`) → **En el pañol** si hay stock de todo (sin contar las cajas
  de los técnicos) o **En compras** si falta algo. Compras (`solicitudes.gestionar_area`) avisa *Llegó: al pañol*.
  El pañol (`entregas.registrar`) *Prepara la entrega* (crea una entrega programada, ADR 027) → **Para retirar** →
  al firmar el técnico, **Entregada**. Si la entrega se cancela, vuelve **En el pañol**. El pañol también puede
  *Pasar a compras*. *Rechazar* (con comentario) lo puede hacer quien tiene la solicitud en su bandeja; *Cancelar*,
  quien la pidió. *Agregar comentario* queda en el historial.
- Todo cambio pasa por `public.cambiar_estado_solicitud` y `public.preparar_entrega_solicitud` (sin update directo).
- Quién la ve: con `solicitudes.ver` (empresa / sus locales / lo propio), quien la pidió y para quién es.
- Quien pide con alcance de empresa puede pedir para otra persona; con alcance propio, solo para sí.
- Avisos nuevos (ADR 030), grupo "Solicitudes": `solicitud.nueva` (a quien aprueba), `solicitud.panol`,
  `solicitud.compras` y `solicitud.estado` (a quien la pidió y a quien la recibe).

## Pendiente (siguiente versión)
~~Tipos y áreas configurables con reglas de derivación (RF-SOL-01/06), reserva de stock al aprobar (RF-STK-04),
descontar stock al entregar, fotos, aprobación opcional por tipo~~ (hecho, ADR 096) y pedidos desde la app.
