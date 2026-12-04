# ADR 010 – Sistema de diseño propio con verificación automática de textos y espacios

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Se exige que los textos entren siempre en sus cajas, que los botones no partan su texto en dos líneas, que el texto quede
centrado y separado de los bordes y que nada se superponga, en panel, app y portal, con usuarios que incluyen personas
con dislexia y técnicos que trabajan con guantes y al sol.

## Decisión
- Tokens únicos (espaciado base 4 px, tipografía, colores semánticos) compartidos entre web y app en `packages/ui`.
- Fuente Atkinson Hyperlegible Next, texto base 16 px, cifras tabulares en datos numéricos.
- Componentes base (shadcn/ui + Tailwind en web; equivalentes en React Native) documentados en Storybook.
- Reglas de texto (una línea, presupuestos de largo, apilado en lugar de achicar) y **controles automáticos en CI**
  (desborde, líneas en botones, centrado, superposición, áreas táctiles, axe-core, regresión visual).

## Alternativas consideradas
- Librería de componentes cerrada (MUI, Ant Design): rápida, pero más difícil de ajustar a estas reglas y de compartir con la app.
- Revisar a mano: no escala y depende de la memoria de quien revisa.

## Consecuencias
- (+) Calidad visual consistente y comprobable; accesibilidad desde el inicio.
- (−) Construir y mantener el sistema de diseño y la matriz de pruebas visuales lleva tiempo en la Fase 0–1.
