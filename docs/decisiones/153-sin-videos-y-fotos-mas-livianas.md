# ADR 153 – Sin videos por ahora y fotos más livianas

**Fecha:** 2026-12-22 · **Estado:** aceptada · **Cambia:** ADR 135 (videos en el reporte del local).

Pedido del dueño (22/12), preocupado por el lugar que ocupan las fotos y los videos: "achiquemos las fotos, y por
ahora no permitamos los videos. Entre foto y video solo permitimos foto." Los demás campos de los formularios (PDF,
documentos, respuestas cortas, opciones) siguen igual.

## Contexto
Las fotos ya se achicaban (1600 px, unos 200 KB en producción). Los videos del reporte del local se subían sin achicar,
hasta 30 MB cada uno: un video pesa como 150 fotos. Los formularios nunca aceptaron videos (el campo **Foto** es solo
imagen y el campo **Archivo** no incluye tipos de video); el único lugar con videos era **Reportar un problema** del
portal del local.

## Decisión
- **Videos apagados:** `VIDEOS_HABILITADOS = false` en `packages/shared/src/videos.ts` (`MAX_VIDEOS_REPORTE` = 0):
  el portal no muestra **Agregar video** ni el texto de los videos, y la sección se llama **Fotos**. La migración
  `20261222000500_sin_videos.sql` saca los tipos `video/*` del bucket `archivos` y lo deja en 4 MB, así tampoco se
  pueden subir por fuera de la pantalla. Los videos que ya están se siguen viendo en el panel y en la app.
- **Fotos más livianas:** lado mayor 1280 px (antes 1600 de ancho, y las fotos verticales quedaban más altas), JPEG
  calidad 0,6 en la app y 0,7 en el navegador: unos 100 KB por foto. Se queda en JPEG y no WebP porque los PDF que
  arma el sistema (pdf-lib) solo aceptan JPEG y PNG.

## Consecuencias
- Para volver a permitir videos: `VIDEOS_HABILITADOS = true` y una migración que devuelva `video/mp4`,
  `video/quicktime`, `video/webm` y 30 MB al bucket (y la prueba 078). Conviene achicarlos antes (720p, un minuto).
- Las fotos ya subidas no cambian.
