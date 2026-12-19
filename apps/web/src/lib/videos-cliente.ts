import { createBrowserClient } from '@supabase/ssr';
import { detectarTipoVideo, TAMANO_MAXIMO_VIDEO, type TipoVideo } from '@gior/shared';

/** Lee el tipo real del video elegido (primeros bytes) y revisa el tamaño, antes de subirlo (ADR 135). */
export async function revisarVideo(archivo: File): Promise<{ tipo: TipoVideo } | { error: 'tipo' | 'tamano' }> {
  if (archivo.size > TAMANO_MAXIMO_VIDEO) return { error: 'tamano' };
  const inicio = new Uint8Array(await archivo.slice(0, 64).arrayBuffer());
  const tipo = detectarTipoVideo(inicio);
  return tipo ? { tipo } : { error: 'tipo' };
}

/** SHA-256 del video, para la constancia del archivo (ADR 038). */
export async function huellaVideo(archivo: File): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', await archivo.arrayBuffer());
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Sube el video directo a Storage con la sesión de la persona (ADR 135): Vercel no acepta pedidos de más de 4,5 MB.
 * La política de Storage decide si puede subir a ese pedido. En modo demo lo recibe /api/demo/video.
 */
export async function subirVideoDirecto(ruta: string, archivo: File, tipo: TipoVideo, demo: boolean): Promise<boolean> {
  try {
    if (demo) {
      const r = await fetch(`/api/demo/video?ruta=${encodeURIComponent(ruta)}`, { method: 'PUT', body: archivo, headers: { 'Content-Type': tipo } });
      return r.ok;
    }
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { error } = await sb.storage.from('archivos').upload(ruta, archivo, { contentType: tipo, upsert: false });
    return !error;
  } catch {
    return false;
  }
}
