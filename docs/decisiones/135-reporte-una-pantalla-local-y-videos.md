# ADR 135 – Reportar un problema en una sola pantalla, con el local elegido y videos cortos

**Cambiada por ADR 157:** sigue siendo una sola pantalla, con menos preguntas y sin el escáner de QR.

**Fecha:** 2026-12-19 · **Estado:** aceptada · **Cambia:** ADR 131 (reporte guiado) · **Completa:** ADR 038 y 128.

Pedidos del dueño (19/12): "Al reportar un problema no me debe preguntar de qué equipo para poder seguir cargando el
problema: debo ver el formulario completo para poder completar lo que pueda y avanzar rápido." · "Si ya tengo un local
seleccionado, no me debería preguntar para qué local es el problema: usá el local seleccionado." · "Dentro del reporte
se deben poder cargar archivos como videos cortos o fotos."

## Decisión
- **Una sola pantalla** (`apps/web/src/app/local/nuevo/NuevoProblema.tsx`): se ven todas las preguntas del reporte
  guiado (ADR 131) y se completa lo que se sepa. Sin pasos, sin Anterior/Siguiente ni pantalla de revisar.
- **Lo único obligatorio es contar qué pasa:** un síntoma, un peligro o el texto de **Contá algo más**.
  Equipo, tipo, ¿Funciona?, ¿Afecta la venta?, ¿Desde cuándo?, horario y contacto son opcionales (las columnas de
  `public.tickets` ya aceptaban null). El teléfono, si se escribe, se revisa. Sin equipo ni tipo, el pedido se llama
  "Otro problema". La urgencia se sigue calculando con lo que haya (con peligro, Urgente sí o sí).
- **Equipo y tipo en listas** (`Selector`), con el QR al lado; la lista arranca en "No es un equipo o no sé cuál".
- **Local:** se usa el elegido en el portal (ADR 128), sin preguntar; se muestra "Local: …" con **Cambiar local**
  (va a `/local/elegir`) si tiene varios. Solo si no hay local elegido aparece la lista **¿En qué local?**.
- **Videos cortos:** hasta 2 por pedido, MP4, MOV o WebM, hasta 30 MB (`packages/shared/src/videos.ts`). El tipo se
  detecta por el contenido (caja `ftyp` / firma EBML), no por el nombre.
  - Vercel no acepta pedidos de más de 4,5 MB, así que el video **no viaja por el servidor**: la acción
    `reportarProblema` crea el pedido y devuelve una ruta por video; el navegador lo sube **directo a Storage** con la
    sesión de la persona (`lib/videos-cliente.ts`, `createBrowserClient`) y después `registrarVideoReporte` lo
    registra con `Repositorio.registrarVideo`.
  - Seguridad: la política de Storage decide si puede subir a ese pedido (`privado.puede_subir_ruta`); la base solo
    registra el archivo si ya está subido y por la misma persona (`privado.archivo_subido`); el servidor relee los
    primeros bytes y el tamaño en Storage, y si no coinciden lo saca (`quitar_archivo`). El SHA-256 lo calcula el
    navegador (en demo lo recalcula el servidor).
  - Base (migración `20261219001600_videos_reporte.sql`): bucket `archivos` hasta 30 MB y con los 3 tipos de video;
    `archivos.tipo_mime` acepta videos, tamaño hasta 30 MB solo para videos (4 MB el resto), **videos solo en
    tickets**, y la extensión de la ruta puede tener números (`mp4`) en la tabla y en `puede_subir_ruta`.
    Prueba pgTAP `078_videos_reporte.sql`.
  - Se miran en **Fotos y archivos** del pedido (`<video controls>`); la URL firmada de un video dura 15 minutos
    (se pide por partes mientras se mira), la del resto sigue en 60 segundos.
  - Modo demo: `/api/demo/video` hace de Storage (solo existe en demo).
- Las fotos siguen igual: se achican en el celular y viajan con el formulario (hasta 3, 4 MB).

## Consecuencias
- Reportar es más rápido: con escribir una línea ya se manda.
- Si falla la subida de un video, el pedido igual queda creado y se avisa ("El pedido se envió, pero un video no se
  pudo subir.").
- Pruebas: `videos.test.ts`, `078_videos_reporte.sql`, `e2e/local.spec.ts` (una pantalla, video, solo texto),
  `e2e/personal.spec.ts` (Cambiar local del supervisor).
