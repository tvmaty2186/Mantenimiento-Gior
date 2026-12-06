# ADR 047 – Seguimiento GPS: cada 2 minutos y 15 días guardado

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño)

## Contexto
Con 35 técnicos (y más a futuro), guardar todas las posiciones para siempre llenaría la base: unas 10.000 por día,
y cada una se copiaba además a `public.auditoria`. El dueño definió: posición cada 2 minutos como mínimo y
guardarlas como máximo 15 días.

## Decisión
- `config_seguimiento.intervalo_seg` entre 30 y 120 segundos (antes hasta 3600). El panel lo valida igual.
- `privado.purgar_ubicaciones()` borra las posiciones con más de 15 días, todos los días a las 4:17 de Argentina
  (pg_cron). Nadie más las puede borrar ni editar: el trigger solo deja borrar dentro de la purga y solo lo viejo.
- Las posiciones ya no se copian a `public.auditoria`: la tabla es su propio registro (solo INSERT para las personas).
- Es la única excepción a "evidencias inmutables" (CLAUDE.md regla 4). Los sellos de ubicación de conformidades,
  entregas y auditorías de herramientas se guardan en sus propias tablas y no se borran.

## Consecuencias
- Migración `20261206000400_retencion_gps.sql` y prueba `031_retencion_gps.sql`.
- Para revisar un recorrido de hace más de 15 días ya no hay datos: si hace falta guardar uno (por un reclamo),
  hay que exportarlo antes.
