# ADR 013 – Constructor de formularios: borrador editable, versiones congeladas y reglas compartidas

**Estado:** Aceptada · **Fecha:** 2026-12-05 · **Amplía:** ADR 005

## Contexto
Los formularios (checklists, informes) se arman en el panel y se completan en la app, a veces sin conexión.
Hay que poder editarlos sin romper respuestas viejas, y las reglas (tipos de campo, condiciones, validación)
tienen que ser **las mismas** en el panel, en la app y en el servidor.

## Decisión
- **Una sola fuente de reglas:** `packages/shared/src/formularios.ts` define los 18 tipos de campo, su configuración,
  las condiciones (`mostrar` / `obligar`), `validarDefinicion` y `validarRespuesta`. La usan el constructor,
  la vista previa, las acciones del servidor y (en la Fase 3) la app.
- **Borrador + versiones:** `formularios.borrador` (jsonb) es lo único editable. Publicar
  (`public.publicar_formulario`) copia el borrador a `formulario_versiones` (inmutable) con número correlativo.
  Las respuestas apuntarán a una versión, nunca al borrador.
- El servidor **vuelve a validar** la definición completa antes de guardar y antes de publicar.
  La base además controla la estructura mínima (`privado.definicion_formulario_valida`) y los tipos conocidos,
  para que nada roto llegue a una versión aunque alguien saltee el panel.
- Estado (`borrador` / `publicado` / `archivado`), número de versión y "cambios sin publicar" los calcula la base:
  el cliente no tiene permiso de escritura sobre esas columnas. No se borran formularios: se archivan.
- Permisos: `formularios.ver`, `formularios.editar` (borrador) y `formularios.publicar` (publicar y archivar).
- Una condición solo puede depender de una pregunta **anterior**: no hay ciclos y la evaluación es en un solo paso.
- Al eliminar una pregunta se quitan las condiciones que dependían de ella.
- Reordenar se hace con botones Subir / Bajar (accesibles con teclado y lector de pantalla). Arrastrar y soltar
  queda como mejora posterior, sin reemplazar a los botones.

## Consecuencias
- (+) Editar un formulario publicado no cambia nada de lo ya respondido.
- (+) La vista previa del panel muestra exactamente lo que va a validar el servidor.
- (−) La definición en jsonb no tiene integridad referencial por campo; se compensa con la validación compartida
  y pruebas.
