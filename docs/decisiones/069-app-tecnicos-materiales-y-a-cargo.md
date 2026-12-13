# ADR 069 – App de técnicos: pedir materiales, A mi cargo y Cómo llegar

**Fecha:** 2026-12-13 · **Estado:** aceptada (lista de faltantes revisada con el dueño)

## Contexto
El técnico solo podía pedir materiales desde el panel, no sabía desde la app qué herramientas tenía a su cargo y
para ir al local tenía que buscar la dirección.

## Decisión
- **Pedir materiales** desde la OT (queda unida a ella con `p_ot`) o desde **Mis pedidos**. Usa la función de la
  base `crear_solicitud` y el catálogo `catalogo_solicitudes`, las mismas del panel (ADR 035). Categorías en la app:
  repuesto, insumo, herramienta, EPP y ropa (la compra la pide administración). Sin talle por ahora.
- **Mis pedidos:** las solicitudes del técnico con su estado; se guardan en el celular para verlas sin señal.
- **A mi cargo:** `asignaciones_herramienta` sin devolver del técnico (asignadas o prestadas), con fecha para
  devolver y **Vencida**. La base ya deja ver solo las propias (permiso `herramientas.ver` propio).
- **Cómo llegar:** abre Google Maps con destino en las coordenadas del local o, si no tiene, su dirección.
- Sin migraciones ni paquetes nativos: llega a los celulares con una actualización automática (EAS Update).

## Consecuencias
- (+) El técnico pide sin llamar ni ir a la oficina y ve el avance.
- (−) Pedir materiales necesita señal (no entra en la cola sin señal del ADR 062).
- Pendiente: talle en ropa y EPP; firmar la entrega en la app.
