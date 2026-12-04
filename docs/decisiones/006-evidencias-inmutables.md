# ADR 006 – Evidencias inmutables: firmas, entregas y ubicación

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
La gestión debe ser digital y sin papel; cada entrega, firma y presencia en un local debe poder demostrarse.

## Decisión
Las tablas de evidencia (`entregas`, `entrega_items`, `sellos_ubicacion`, `conformidades`, `stock_movimientos`,
`terminos_aceptaciones`, historiales, `auditoria`) solo admiten inserción. La hora oficial es la del servidor.
Las entregas guardan un hash SHA-256 del contenido y generan un comprobante PDF. Las correcciones son registros nuevos.

## Consecuencias
- (+) Registro confiable ante reclamos o auditorías.
- (−) Los errores de carga no se "borran": se corrigen con un registro nuevo (la interfaz lo hace simple).
