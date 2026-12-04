# ADR 008 – Eventos de dominio con bandeja de salida transaccional

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Cada acción dispara efectos (push, emails, PDFs, resúmenes, alertas). Si un servicio externo falla, el efecto no puede perderse.

## Decisión
Cada operación escribe un registro en `eventos` en la misma transacción que los datos. Procesadores asíncronos
(cola pgmq + Edge Functions) consumen los eventos con reintentos y cola de errores.

## Consecuencias
- (+) Efectos garantizados; historial de negocio legible; base para trazabilidad, resúmenes y el agente de IA.
- (−) Los efectos son eventualmente consistentes (segundos de demora).
