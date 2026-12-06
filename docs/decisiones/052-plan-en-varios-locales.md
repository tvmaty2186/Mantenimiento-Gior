# ADR 052 – Plan en varios locales de una vez

**Fecha:** 2026-12-06 · **Estado:** aceptada (pedido del dueño). Suma al ADR 020 y al 051.

## Contexto
Con 70 locales, armar "aire acondicionado cada 3 meses" local por local son 70 altas iguales.

## Decisión
- Pantalla **Plan en varios locales** (`/admin/planes/varios`, permiso `planes.administrar`), con el mismo
  formulario del plan, pero en vez de Local y Equipo:
  - **Locales**: casillas, con "Todos los locales".
  - **Tipo de equipo** (opcional): sin tipo, un plan por local; con tipo, un plan por cada equipo activo de ese
    tipo en esos locales (regla en `lib/planes-varios.ts`, la misma en pantalla y en el servidor).
  - Antes de crear muestra cuántos planes se van a crear. Tope: 500 por vez.
- Se crean como planes comunes (cada uno se edita, pausa o borra por separado). No hay "plan madre".
- `Repositorio.crearPlanes`: un solo insert en Supabase, así se crean todos o ninguno. Los permisos y
  validaciones son los mismos de siempre (RLS y `validar_plan`).
- El formulario sugerido sale del tipo de equipo elegido (ADR 051).

## Consecuencias
- Sin migraciones. Pruebas: `e2e/planes-varios.spec.ts`, ruta en `e2e/diseno.spec.ts` y unitarias de la regla.
- Si más adelante se quiere cambiar los 70 planes juntos, se puede sumar "editar en grupo" sobre la lista.
