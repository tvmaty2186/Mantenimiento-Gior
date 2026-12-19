# ADR 122 – "Seleccionar todos" en las listas desplegables de varias opciones

**Fecha:** 2026-12-19 · **Estado:** aceptada (pedido del dueño: "para seleccionar locales a cargo falta en la lista
desplegable la opción de seleccionar todos").

## Decisión
- `Desplegable` (`packages/ui`) con `multiple`: debajo de **Buscar**, el botón **Seleccionar todos** suma todas las
  opciones que muestra la lista (si se escribió en Buscar, solo las encontradas). Si ya están todas, el mismo botón dice
  **Quitar todos** y las saca. Con una sola opción no aparece.
- Vale para toda lista múltiple del panel (locales a cargo, tipos de equipo, técnicos, etc.), no solo para locales.
- Prueba: `apps/web/e2e/usuarios.spec.ts` (elige todos, quita todos, quedan todas como etiquetas).

## Consecuencias
- (+) Dar todos los locales a un supervisor o coordinador es un toque, no 50.
- Manual: `gestion/usuarios.md` y NOVEDADES.
