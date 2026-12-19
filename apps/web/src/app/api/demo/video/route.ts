import { modoDemo } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

/**
 * Solo en modo demo (ADR 135): hace de Storage para los videos del reporte. Con Supabase el navegador sube el video
 * directo a Storage con la sesión de la persona; esta ruta no existe (404).
 */
export async function PUT(pedido: Request) {
  if (!modoDemo()) return new Response('No encontrado', { status: 404 });
  const ruta = new URL(pedido.url).searchParams.get('ruta') ?? '';
  const { empresa } = await contexto();
  if (!empresa) return new Response('Sin empresa', { status: 403 });
  const { guardarVideoDemo } = await import('@/lib/datos/demo');
  const ok = await guardarVideoDemo(empresa.id, ruta, new Uint8Array(await pedido.arrayBuffer()));
  return new Response(null, { status: ok ? 200 : 403 });
}
