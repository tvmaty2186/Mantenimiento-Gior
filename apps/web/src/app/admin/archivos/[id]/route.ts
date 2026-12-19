import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

/**
 * Abre un archivo (ADR 038). Con Supabase redirige a una URL firmada de 60 segundos;
 * en modo demo devuelve el contenido. Quién lo puede ver lo decide la base (RLS), no esta ruta.
 */
export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const { empresa } = await contexto();
  const id = decodeURIComponent((await params).id);
  const archivo = empresa ? await (await repositorio()).abrirArchivo(empresa.id, id) : null;
  if (!archivo) return new Response('No encontrado', { status: 404 });
  if (archivo.tipo === 'url') {
    return new Response(null, { status: 302, headers: { Location: archivo.url, 'Cache-Control': 'private, no-store' } });
  }
  return new Response(archivo.datos as BodyInit, {
    headers: {
      'Content-Type': archivo.mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
