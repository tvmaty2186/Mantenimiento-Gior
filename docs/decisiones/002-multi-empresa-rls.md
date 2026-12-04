# ADR 002 – Multi-empresa con aislamiento por RLS

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Gior gestiona el mantenimiento de varias empresas gastronómicas. Los datos de cada empresa no deben mezclarse.

## Decisión
Una sola base de datos compartida. Toda tabla de negocio lleva `empresa_id` y políticas **RLS** que limitan el acceso
según las membresías del usuario. Gior opera como superadministrador.

## Alternativas consideradas
- Una base por empresa: aislamiento físico, pero costo y mantenimiento multiplicados.
- Filtrar solo en la aplicación: un error de código expondría datos de otra empresa.

## Consecuencias
- (+) Aislamiento garantizado por la base aunque falle el código de la aplicación.
- (−) Toda tabla nueva requiere políticas y pruebas pgTAP de aislamiento (obligatorio en CI).
