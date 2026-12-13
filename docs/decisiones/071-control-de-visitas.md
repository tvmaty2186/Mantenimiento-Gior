# ADR 071 – Control de visitas

**Fecha:** 2026-12-13 · **Estado:** aceptada (lista de faltantes revisada con el dueño)

## Contexto
Desde el ADR 060 cada iniciar, pausar y finalizar hecho en la app guarda dónde estaba el técnico y a cuántos metros
del local. Solo se veía OT por OT, en su historial. La gerencia necesita revisarlo por técnico y por período.

## Decisión
- Pantalla **Control de visitas** (`/admin/seguimiento/visitas`), con botón en Seguimiento. Permiso
  `tecnicos.consultar_ubicacion` (el mismo de Seguimiento).
- Filtro Desde / Hasta con los mismos atajos que Reportes (`lib/periodo.ts`); por defecto, los últimos 30 días.
- **Por técnico:** acciones en la app, cuántas a más de 200 m del local (`LEJOS_DEL_LOCAL_M`), cuántas en locales
  sin ubicación cargada y **horas en el local**: de cada "en curso" a la pausa o finalización siguiente de esa OT,
  solo si las dos se hicieron cerca del local (`lib/visitas.ts`, función pura con pruebas).
- **Hechas lejos del local:** fecha, técnico, OT (enlace), local, acción y distancia.
- Datos: `Repositorio.accionesConUbicacion()` lee `ot_historial` con ubicación (demo y Supabase). Sin migraciones:
  la base ya guardaba todo y su seguridad deja leerlo a quien ve las OT.

## Consecuencias
- (+) Se controla la presencia en el local sin pedirle nada nuevo al técnico.
- (−) Lo que se hace desde el panel no lleva ubicación y no aparece. Las horas solo cuentan tramos completos.
- Pendiente: marcar "llegué / me fui" aparte de la OT (check-in/out) necesita tabla nueva.
- Pruebas: `src/lib/visitas.test.ts`, `e2e/visitas.spec.ts` y ruta en `e2e/diseno.spec.ts`.
