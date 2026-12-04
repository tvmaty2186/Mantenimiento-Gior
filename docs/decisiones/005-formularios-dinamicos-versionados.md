# ADR 005 – Formularios dinámicos en JSON con versionado

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Los formularios deben ser 100 % editables por los usuarios (secciones, todo tipo de campos, condicionales) y las
respuestas viejas no pueden perder sentido cuando un formulario cambia.

## Decisión
La definición de cada formulario es un documento JSON validado por esquema y guardado en `formulario_versiones`.
Publicar congela una versión; editar crea otra. Cada respuesta referencia la versión exacta. Los tipos de campo son
módulos en `packages/shared` con validación y componentes web/móvil.

## Alternativas consideradas
- Una tabla por formulario / columnas fijas: imposible de configurar sin programar.
- Campos como filas sin versionado: las respuestas viejas quedarían inconsistentes al editar.

## Consecuencias
- (+) Flexibilidad total y trazabilidad histórica.
- (−) Los reportes sobre respuestas requieren consultas sobre JSON (se agregan índices y vistas cuando haga falta).
