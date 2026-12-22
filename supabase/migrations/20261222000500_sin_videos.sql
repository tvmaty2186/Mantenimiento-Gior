-- =====================================================================================
-- Videos apagados por ahora (ADR 153, pedido del dueño): ocupan mucho lugar.
-- El bucket `archivos` deja de aceptar videos nuevos; los que ya están se siguen viendo (los `check` de
-- public.archivos no cambian). Coincide con VIDEOS_HABILITADOS = false de packages/shared/src/videos.ts.
-- Para volver a permitirlos: otra migración que devuelva 'video/mp4', 'video/quicktime' y 'video/webm' y 30 MB.
-- =====================================================================================

update storage.buckets
   set file_size_limit = 4194304,
       allowed_mime_types = array[
         'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
 where id = 'archivos';
