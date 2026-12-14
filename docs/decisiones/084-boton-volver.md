# ADR 084 – Botón Volver y barra de arriba en todas las pantallas

**Fecha:** 2026-12-14 · **Estado:** aceptada (pedido del dueño)

## Contexto
En el panel, unas 45 pantallas tenían su propio botón **Volver** a una ruta fija y el resto (listas, Reportes,
Agenda, el portal del encargado) no tenía ninguno. En la app de técnicos, la OT, el formulario, un aviso, una
entrega, una auditoría y Pedir materiales no mostraban la campanita ni el menú ⋮, y si se abrían desde un aviso
push no había flecha para volver. El dueño pidió **Volver en todas las pantallas** y **la barra de arriba en todas**.

## Decisión
- Panel y portal del encargado: el layout pone `BotonVolver` arriba del contenido de **toda** pantalla menos
  `/admin` y `/local`. Vuelve con el historial del navegador (conserva filtros); si la pestaña no tiene pantalla
  anterior del panel (se entró desde un aviso o un enlace), va a `destinoVolver(ruta)` (`src/lib/volver.ts`):
  la lista de la sección (`/admin/<sección>`), `/admin` o `/local`. Se sacaron los Volver de cada página.
- App de técnicos: todas las pantallas con sesión (menos Mis OTs, que tiene ☰) llevan a la izquierda **←**
  (`BotonVolver`: `router.back()` o, sin historial, Mis OTs) y a la derecha campanita y ⋮ (`BarraDerecha`).
- Ingresar, Bienvenida, elegir empresa, términos y la página pública de la credencial siguen sin barra: son
  anteriores a entrar o públicas.

## Consecuencias
- (+) Un solo botón, en el mismo lugar, en todas las pantallas.
- (−) Volver ya no va a un lugar fijo: va a donde estabas (más natural, pero distinto de antes).
- Pruebas: `apps/web/e2e/volver.spec.ts`, `apps/web/src/lib/volver.test.ts`.
