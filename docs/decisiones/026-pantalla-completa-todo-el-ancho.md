# ADR 026 – A pantalla completa, el panel usa todo el ancho

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Las fichas y formularios del panel tenían un ancho máximo (entre 768 y 1152 px). En monitores grandes quedaba
una columna angosta con mucho espacio vacío a la derecha. Quien usa el sistema pidió que, a pantalla completa,
todo ocupe el ancho de la pantalla de izquierda a derecha, como Odoo.

## Decisión
- Las pantallas del panel no limitan el ancho de su contenido: usan todo el ancho de `<main>` (solo el relleno lateral).
- Se mantiene el ancho de lectura en párrafos de ayuda y el ancho chico de campos cortos (código, fechas).
- Control automático en `e2e/diseno.spec.ts`: a 1920 px, el contenido de cada pantalla con sesión ocupa todo el ancho útil.
  Toda pantalla nueva entra en esa lista (regla 10 de `CLAUDE.md`).

## Consecuencias
- Reemplaza la fila "Escritorio ancho" del doc 11 §5 (antes: ancho máximo 1440 px).
- Los formularios con una sola columna quedan muy anchos en monitores grandes; se pueden pasar a dos o tres columnas
  sin violar esta regla.
