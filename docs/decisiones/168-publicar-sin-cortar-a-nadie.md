# ADR 168 – Publicar una versión sin cortar a quien está cargando algo

**Fecha:** 2026-12-29 · **Estado:** aceptada

## Contexto
El dueño estaba cargando un proveedor cuando se publicó otra versión: vio "Algo salió mal" y perdió lo escrito. Next identifica cada
acción del servidor con una clave que, si no se fija, cambia en cada publicación: la pantalla abierta pide acciones que ya no existen.

## Decisión
- **Clave fija** `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` en Vercel (Production, tipo sensible; no va en el repositorio). Con la misma clave,
  los identificadores no cambian entre versiones y lo que se estaba cargando se guarda igual. Si se rota, vale desde la publicación
  siguiente y esa única vez corta a quien tenga una pantalla abierta.
- Si igual pasa (se movió o se quitó la acción): el formulario **conserva lo escrito** y lo dice; fuera de un formulario, la pantalla
  ofrece **Actualizar ahora**. No se registra como error del sistema.
- La recarga automática (ADR 064) no actúa si la persona escribió algo en esa pantalla.
