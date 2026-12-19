-- =====================================================================================
-- Videos cortos en los pedidos (ADR 135).
-- El local puede mandar hasta 2 videos cortos (MP4, MOV o WebM, hasta 30 MB) con el pedido que reporta.
-- · El video va directo del celular a Storage (Vercel no acepta pedidos de más de 4,5 MB); después se registra en
--   public.archivos como cualquier archivo: solo si ya está subido, por la misma persona (privado.archivo_subido).
-- · Solo en tickets: en el resto de las entidades siguen las fotos y documentos de 4 MB.
-- · Los valores coinciden con packages/shared/src/videos.ts.
-- =====================================================================================

update storage.buckets
   set file_size_limit = 31457280,
       allowed_mime_types = array[
         'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'video/mp4', 'video/quicktime', 'video/webm']
 where id = 'archivos';

alter table public.archivos drop constraint archivos_tipo_mime_check;
alter table public.archivos add constraint archivos_tipo_mime_check check (tipo_mime in (
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'video/mp4', 'video/quicktime', 'video/webm'));

-- Fotos y documentos hasta 4 MB; videos hasta 30 MB.
alter table public.archivos drop constraint archivos_tamano_check;
alter table public.archivos add constraint archivos_tamano_check
  check (tamano between 1 and (case when tipo_mime like 'video/%' then 31457280 else 4194304 end));

-- Videos solo en pedidos (tickets).
alter table public.archivos add constraint archivos_video_solo_ticket
  check (tipo_mime not like 'video/%' or entidad = 'ticket');

-- La extensión del archivo puede tener números ("mp4").
alter table public.archivos drop constraint archivos_check;
alter table public.archivos add constraint archivos_ruta_check
  check (ruta ~ ('^' || empresa_id::text || '/' || entidad || '/' || entidad_id::text || '/[0-9a-f-]{36}\.[a-z0-9]{3,4}$'));

-- Storage: la ruta también puede terminar en una extensión con números ("mp4"). Lo demás, igual que antes.
create or replace function privado.puede_subir_ruta(p_ruta text)
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_partes text[];
begin
  if p_ruta is null or p_ruta !~ '^[0-9a-f-]{36}/[a-z_]+/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{3,4}$' then
    return false;
  end if;
  v_partes := string_to_array(p_ruta, '/');
  return privado.puede_subir_entidad(v_partes[2], v_partes[3]::uuid, v_partes[1]::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;
