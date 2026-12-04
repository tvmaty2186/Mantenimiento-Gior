# ADR 007 – Sincronización "primero local" por operaciones idempotentes

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Los técnicos trabajan con señal intermitente y los datos de campo (formularios, fotos, firmas, ubicación) son evidencia
que no puede perderse ni duplicarse.

## Decisión
La app trabaja contra SQLite local. Subida: cola local de **operaciones** con `operacion_id` UUID, procesadas por el
servidor de forma idempotente. Bajada: cambios por **cursor global `seq`** (secuencia del servidor) con lápidas para
lo que sale del conjunto del técnico. Archivos con nombre por hash y subida reanudable.
Conflictos: el servidor decide, pero el trabajo de campo se acepta y se marca; lo irresoluble va a una bandeja de conflictos.

## Alternativas consideradas
- Sincronizar filas con "última escritura gana" por fecha: depende del reloj del celular y pisa datos en silencio.
- Motores de sincronización de terceros (PowerSync, ElectricSQL): válidos; se reevaluarán si el protocolo propio
  resulta costoso de mantener. El diseño por operaciones es compatible con migrar.

## Consecuencias
- (+) Cero pérdidas y cero duplicados demostrables con pruebas; trazabilidad de cada acción de campo.
- (−) Cada operación de la app requiere su función de servidor y sus reglas de conflicto.
