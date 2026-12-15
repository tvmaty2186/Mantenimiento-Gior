# ADR 097 – Entregar herramientas con código desde una solicitud

**Fecha:** 2026-12-15 · **Estado:** aceptada (pedido del dueño: "Dale hace todo", punto 4).

## Contexto
ADR 036 dejó pendiente la entrega de herramientas desde una solicitud. Hasta ahora una solicitud de tipo
"Herramienta" se resolvía con una entrega común (texto libre) y la herramienta con código se prestaba aparte, desde
su ficha, sin quedar unida al pedido.

## Decisión
- `public.asignaciones_herramienta` suma `solicitud_id` (opcional): la asignación o el préstamo sabe de qué
  solicitud salió.
- `public.entregar_herramienta_solicitud(solicitud, herramienta, modalidad, vence, nombre, firma, firma_escrita,
  version)`: pide `entregas.registrar` y `herramientas.administrar`, la solicitud "En el pañol" y una herramienta de la
  empresa. Usa `entregar_herramienta` (mismas reglas: disponible, firma o nombre escrito, plazo del préstamo) para
  quien es la solicitud, con el código de la solicitud como motivo, y la une a la solicitud.
- Cuenta lo entregado contra la cantidad pedida (suma de renglones, mínimo 1). Si no falta nada, libera reservas,
  pasa a **Entregada** y avisa. Si falta, queda en el pañol con "Herramienta entregada: … Falta N." en el historial.
- **Panel:** en la ficha de una solicitud de categoría herramienta "En el pañol", sección **Prestar o asignar**:
  Herramienta (solo las disponibles), Asignación o préstamo, Devolver antes de y la firma de quien recibe. En "Qué se
  pide" se listan las **Herramientas entregadas**. La entrega común (**Preparar entrega**) sigue disponible.
- Sin cambios en la app de técnicos: la herramienta aparece en **A mi cargo** como cualquier préstamo.

## Consecuencias
- La herramienta queda con dueño y vencimiento desde el mismo pedido, con firma y hash como cualquier préstamo.
- Migración `20261215000500_herramientas_desde_solicitud.sql`; prueba `054_herramientas_solicitud.sql`.
