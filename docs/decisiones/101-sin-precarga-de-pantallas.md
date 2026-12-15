# ADR 101 – Sin precarga automática de pantallas en el panel

**Fecha:** 2026-12-16 · **Estado:** aceptada (reclamo del dueño: "donde más lento estaba, casi que no llegaba ni a
abrir, era en la de locales... ayer anduvo bien").

## Problema
`next/link` precarga en segundo plano cada pantalla a la que apunta un enlace visible. En el panel todas las
pantallas son dinámicas (sesión y permisos), así que cada precarga es un armado completo en el servidor con sus
consultas. Al abrir **Inicio** se pedían unas 40 pantallas; en **Locales**, una por fila, y desde el ADR 091 (14/12,
lápiz en cada fila) dos por fila: con 66 locales, más de 130 pedidos. El servidor se saturaba y el toque de la
persona quedaba esperando atrás de todos.

## Decisión
- `componentes/Enlace.tsx`: igual a `next/link` pero con `prefetch={false}` por defecto. Todo el panel lo importa
  como `Link` (`import Link from '@/componentes/Enlace'`); no usar `next/link` directo.
- Prueba `e2e/navegacion.spec.ts`: abrir Inicio o Locales no hace ningún pedido de precarga.

## Consecuencias
- Cada toque espera solo su propia pantalla. La barra de carga del ADR 100 muestra que se está yendo.
- Si alguna pantalla puntual necesita abrir al instante, se le puede poner `prefetch` a ese enlace solo.
