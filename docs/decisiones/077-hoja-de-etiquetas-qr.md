# ADR 077 – Hoja de etiquetas QR por local

**Fecha:** 2026-12-13 · **Estado:** aceptada

## Contexto
Cada equipo ya tenía su etiqueta QR (una por pantalla, `/admin/equipos/<id>/etiqueta`), y el portal del encargado
y la app de técnicos abren el equipo al escanearla. Para arrancar en unos 70 locales hay que imprimir cientos de
etiquetas: de a una no es práctico.

## Decisión
- Nueva pantalla **Etiquetas QR** (`/admin/equipos/etiquetas?local=<id>`): todos los equipos activos del local,
  una etiqueta por equipo (QR, código, nombre y local), en grilla de 3 por fila al imprimir en A4 y sin cortarse
  entre hojas. Sin `local`, los de toda la empresa ordenados por local y código.
- Se entra con **Imprimir etiquetas** en la ficha del local (sección Equipos) y en la lista de Equipos. Pide `equipos.ver`.
- El armado del QR quedó en `src/lib/etiquetas.ts` y lo usan la etiqueta suelta y la hoja: el QR abre `/e/<código>`
  sobre `GIOR_URL_PUBLICA` (o el dominio en uso).
- Sin migraciones ni datos nuevos.

## Consecuencias
- (+) Se imprime la hoja de un local y se pegan las etiquetas en una sola visita.
- (−) El tamaño final depende de la impresora (la pantalla pide imprimir al 100 %). Las etiquetas compradas ya
  impresas se siguen asignando de a una (ADR de etiquetas compradas).
- Pruebas: `e2e/etiquetas.spec.ts` ("la hoja de etiquetas del local trae un QR por equipo") y ruta en `e2e/diseno.spec.ts`.
