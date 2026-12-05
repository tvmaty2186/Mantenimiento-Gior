# ADR 022 – Documentos con vencimiento (sin archivo por ahora)

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
Los locales tienen habilitaciones, certificados de fumigación, carga de matafuegos y seguros que vencen.
Si vencen sin que nadie lo note hay multas o clausuras. Todavía no hay cuenta de Supabase, así que no
podemos guardar archivos en Storage.

## Decisión
- Tabla `documentos`: nombre, categoría (enum fijo), de la empresa / de un local / de un equipo, número,
  fecha de emisión, vencimiento, días de aviso, **enlace https** al archivo (Drive, OneDrive, etc.), notas y activo.
- Si tiene equipo, el local lo pone el trigger (`privado.validar_documento`): no puede quedar en otro local.
- **El estado no se guarda, se calcula** (`estadoDocumento` en `@gior/shared`): vencido si la fecha ya pasó
  (el mismo día todavía vale), por vencer si faltan `aviso_dias` o menos, vigente si falta más, "no vence" sin fecha.
  Así no hace falta una tarea diaria que lo actualice.
- Permisos existentes: `documentos.ver` (empresa o locales: el encargado ve solo los de su local, no los de la
  empresa), `documentos.subir` (cargar y editar) y `documentos.administrar` (todo).
- No se borran: se marcan como "no en uso". Cada cambio queda en la auditoría.
- El tablero (ADR 021) muestra los documentos vencidos y por vencer.

## Consecuencias
- Cuando esté Storage se agrega `documento_versiones` (archivo privado, URL firmada corta) y el enlace queda
  como alternativa.
- Pendiente: avisos por correo o push antes del vencimiento (necesita cuentas), categorías propias por empresa.
