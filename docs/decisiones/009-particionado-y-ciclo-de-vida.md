# ADR 009 – Particionado por mes y ciclo de vida de datos

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Ubicaciones, eventos, auditoría y movimientos crecen millones de filas por año.

## Decisión
Particionar por mes (pg_partman) las tablas de solo inserción de alto volumen; índices BRIN por fecha; archivar a
Parquet en almacenamiento después de 24 meses (configurable); retención configurable por tipo de dato.

## Consecuencias
- (+) Rendimiento estable con el crecimiento; archivado y borrado instantáneos.
- (−) Las claves primarias de esas tablas incluyen la fecha; consultas antiguas pasan por el archivo.
