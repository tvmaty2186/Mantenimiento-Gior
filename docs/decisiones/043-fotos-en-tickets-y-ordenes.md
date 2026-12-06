# ADR 043 – Fotos y archivos en tickets y órdenes de trabajo

**Fecha:** 2026-12-06 · **Estado:** aceptada

## Contexto
Los encargados y los técnicos necesitan mostrar el problema y el trabajo con fotos (una pérdida, un equipo roto,
el antes y el después) y adjuntar papeles (un presupuesto, un remito). Ya existía la tabla `archivos` con Storage
privado (ADR 038), usada por documentos y auditorías (ADR 041).

## Decisión
- `archivos.entidad` admite `ticket` y `orden`. Ruta en Storage: `{empresa}/{ticket|orden}/{id}/{uuid}.{ext}`.
- Quién ve y quién sube es lo mismo: en un ticket, quien puede ver el ticket (`privado.puede_ver_ticket`);
  en una OT, quien puede verla (`privado.puede_en_ot('ordenes.ver', ...)`: técnico asignado, coordinación del local,
  administración). Lo deciden `privado.puede_ver_entidad` y `privado.puede_subir_entidad`.
- Sección **Fotos y archivos** en la ficha del ticket y en la de la OT: fotos en miniatura (se abren grandes al
  tocarlas), los demás archivos en lista con **Ver**, y el botón **Subir foto o archivo**.
- En el celular la foto se achica antes de subir (JPG, lado mayor 1600 px): `apps/web/src/lib/fotos.ts`, también
  usado por las auditorías. Límite 4 MB; tipos PDF, foto, Word o Excel (el servidor mira el tipo real).
- Nada se borra: lo subido queda como evidencia (como el resto de `archivos`).
- Se puede subir aunque el ticket o la OT estén cerrados (a veces la foto se saca después).

## Consecuencias
- Migración `20261206000300_fotos_tickets_ordenes.sql` y prueba pgTAP `030_fotos_tickets_ordenes.sql`.
- Acción genérica `subirArchivoEntidad` (`apps/web/src/componentes/archivos/`), lista para sumar otras entidades.
- La app móvil usará las mismas reglas.
