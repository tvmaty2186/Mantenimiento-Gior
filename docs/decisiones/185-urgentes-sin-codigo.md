# ADR 185 – Avisos a quien asigna sin el código en el título

**Fecha:** 2026-12-30 · **Estado:** aceptada · Sigue al ADR 182.

## Contexto
El ADR 182 dejó los avisos con "qué pasó" arriba y el código al final, pero tres avisos a quien asigna los arma otra función
(`privado.despachar_ot` y `privado.revisar_inmediatas`) y seguían titulando con el código: "Urgente para asignar: OT-000123",
"Sin técnico disponible: OT-000123" y "Sin atender: OT-000123". Quien lo lee tiene que abrirlo para saber de qué se trata.

## Decisión
- El título dice qué es el trabajo: "Urgente para asignar: Pierde gas la hornalla", "Sin técnico disponible: …", "Sin atender: …".
- Abajo, el local, lo que hay que hacer y el código al final: "Belgrano. Todavía no tiene técnico. · OT-000123".
- Migración `20261230006001_urgentes_sin_codigo.sql`; prueba 019 al día. El modo demo hace lo mismo.

## Consecuencias
- Los avisos ya guardados no cambian (son evidencia). Los nuevos se leen sin abrirlos.
