# ADR 065 – Menús de la app: ☰ a la izquierda y ⋮ a la derecha

**Fecha:** 2026-12-07 · **Estado:** aceptada (pedido del dueño); el menú ☰ lo reemplaza el Inicio con botones (ADR 121). El ⋮ sigue igual.

## Contexto
Mis OTs tenía abajo de la lista los botones Auditorías, Cambiar empresa, Salir y Buscar actualizaciones: ocupaban
lugar y se mezclaban con el trabajo. El dueño pidió el patrón conocido de Android: hamburguesa y tres puntitos.

## Decisión
- **☰ (izquierda, "Menú")** en Mis OTs: panel lateral con el nombre de la app y la empresa, y las pantallas
  (**Mis OTs**, **Auditorías**). Lo nuevo que se agregue a la app (pantallas) va acá.
- **⋮ (derecha, "Más opciones")** en Mis OTs y Auditorías: **Buscar actualizaciones** / **Actualizar ahora**,
  **Cambiar empresa** (si hay más de una), **Salir** y la versión. Las opciones de la cuenta y de la app van acá.
  Un punto naranja en ⋮ avisa que ya bajó una versión nueva.
- Sin paquetes nativos nuevos (Modal de React Native e íconos de `@expo/vector-icons`): llega por actualización
  automática, sin APK nuevo. Botones de 48 × 48 con nombre para lector de pantalla.
- En Mis OTs queda solo **Probar de nuevo** (si hubo error) y el aviso de auditorías pendientes.

## Consecuencias
- (+) Pantalla de trabajo más limpia; lugar fijo para sumar funciones.
- (−) Salir y Cambiar empresa quedan a un toque más.
