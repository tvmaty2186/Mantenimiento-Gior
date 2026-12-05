# ADR 031 – Manual técnico de usuario y material para videos tutoriales

**Fecha:** 2026-12-05 · **Estado:** aceptada

## Contexto
La empresa quiere un manual de integración en video (tutoriales por perfil: gestión, técnicos, encargados).
Los videos se hacen en el repo `gior-videos` cuando el sistema esté terminado, pero necesitan un manual exacto y
capturas de cada paso. Escribirlo todo al final sería lento y saldría desactualizado.

## Decisión
1. El manual vive en `docs/manual/` (una ficha por pantalla, cada botón explicado, acciones paso a paso) y se
   actualiza **en el mismo cambio** que la interfaz. Los cambios se anotan en `docs/manual/NOVEDADES.md`.
2. Ingeniería prepara el material para grabar: datos demo en todos los estados, modo captura
   (`GIOR_MODO_CAPTURA=1`), script de capturas por paso con posiciones, selectores estables.
3. Detalle y formato en `docs/13-manual-y-material-para-videos.md`.

## Consecuencias
- Un cambio de pantalla sin su ficha del manual no se da por terminado (lo controla el revisor).
- El modo captura y el script de capturas quedan como tareas pendientes de ingeniería (doc 13 § 4).
