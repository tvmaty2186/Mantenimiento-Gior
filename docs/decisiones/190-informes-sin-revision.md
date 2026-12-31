# ADR 190 – Los informes diarios no se revisan, y sin cuadro de días con actividad

**Fecha:** 2026-12-31 · **Estado:** aceptada · **Reemplaza en parte:** ADR 183

## Contexto
La tanda 4 de la auditoría de diseño (ADR 183) agregó en el panel la revisión de informes:
- **Marcar revisado** en el informe diario de cada técnico, con comentario;
- la columna **Revisado** en Informes diarios;
- la tarjeta **Informes de ayer sin revisar** en Inicio.

Fue una propuesta de la auditoría, no un pedido. El dueño aclaró que los informes diarios no necesitan revisión.

## Decisión
- Se sacan del panel:
  - la tarjeta de Inicio;
  - la columna **Revisado**;
  - la sección **Revisión** con **Marcar revisado**;
  - la acción de servidor y los métodos `revisionesInforme` / `revisarInforme` del `Repositorio`, en demo y en
    Supabase.
- La tabla `public.revisiones_informe` queda en la base sin uso, con su RLS y su prueba (110). No se borra porque
  las migraciones publicadas no se editan y no molesta. Si hace falta, se elimina con una migración nueva.
- La e2e "se marca como revisado" pasa a comprobar que no aparece.
- **Días con actividad** (mismo día, pedido del dueño: "no hace falta"): se saca del informe del técnico el cuadro
  de la derecha con los últimos 60 días. El informe ocupa todo el ancho. Para cambiar de día quedan **Día anterior**,
  **Día siguiente** y **Ir a otro día**. `informeDiarioDias` sigue en el `Repositorio` porque lo usa En vivo.
