# ADR 163 – Foto de los artículos y de las herramientas

**Fecha:** 2026-12-24 · **Estado:** aceptada (pedido del dueño).

## Contexto
Ni los artículos de stock ni las herramientas tenían foto. Al pedir algo no había con qué comparar, y las fotos que los técnicos
ya sacan en las auditorías no se veían en la herramienta.

## Decisión
- `articulos.foto_archivo_id` y `herramientas.foto_archivo_id`, siempre **opcionales**. Se guardan como los demás archivos
  (`archivos`, entidades `articulo` y `herramienta`, solo imágenes). La columna no se escribe a mano: la pone la base.
- **Herramienta: vale la última foto**, venga de la auditoría (al responderla) o del panel. Las ya auditadas arrancan con la suya.
- La carga, cambia o quita quien administra (`articulos.administrar` / `herramientas.administrar`), con `quitar_foto`.
  Quitar una cargada en el panel la borra y la herramienta vuelve a la última de la auditoría. **La de la auditoría es prueba:
  nunca se borra**, solo deja de mostrarse.
- La foto del artículo la ve quien ve el stock o puede pedir (`catalogo_solicitudes` la devuelve). La de la herramienta, quien ve
  la herramienta, aunque la auditoría sea de otro técnico; las demás respuestas de esa auditoría siguen sin verse.
- Se ve en la ficha, en las tablas de Stock y Herramientas, al pedir (panel y app), en la solicitud y en A mi cargo de la app.
  Si nada de la lista tiene foto, la tabla queda como antes.

## Consecuencias
- (+) Se reconoce lo que se pide y lo que se tiene, sin cargar fotos de más.
- (−) Las miniaturas usan la misma foto achicada a 1280 px (no hay copias más chicas); se cargan recién al verse en pantalla.
- Migración `20261224001400`, pruebas `100_fotos_articulos_herramientas.sql` y `e2e/fotos-fichas.spec.ts`.
