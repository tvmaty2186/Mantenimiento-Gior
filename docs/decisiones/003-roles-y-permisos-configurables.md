# ADR 003 – Roles y permisos configurables con alcances

**Estado:** Aceptada · **Fecha:** 2026-12-04

## Contexto
Todavía no está definido qué podrá hacer cada rol, y cada empresa puede organizarse distinto.

## Decisión
RBAC configurable: catálogo de **permisos** definido en código; **roles** creados en el panel; cada permiso de un rol
tiene un **alcance** (`empresa`, `locales_asignados`, `propio`). La función SQL `tiene_permiso` se usa en todas las
políticas RLS y la interfaz usa el mismo catálogo para mostrar u ocultar opciones. Único rol fijo: superadministrador.

## Alternativas consideradas
- Roles fijos en código: simple, pero cada cambio requiere programar.
- Permisos por atributos (ABAC) completos: más flexible, pero más complejo de entender y configurar.

## Consecuencias
- (+) Se crean o ajustan roles sin programar.
- (+) La seguridad real sigue a la configuración.
- (−) Cada funcionalidad nueva debe declarar sus permisos en el catálogo.
