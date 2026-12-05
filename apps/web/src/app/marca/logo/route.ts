import { repositorio } from '@/lib/datos';

/**
 * Solo modo demo: logos e imágenes de marca guardados en memoria (?clave=sistema, empresa:id o local:id).
 * Con Supabase salen de Storage (bucket público 'marca').
 */
export async function GET(pedido: Request) {
  const clave = new URL(pedido.url).searchParams.get('clave') ?? 'sistema';
  const logo = await (await repositorio()).logoMarca(clave);
  if (!logo) return new Response('No encontrado', { status: 404 });
  return new Response(logo.datos as BodyInit, {
    headers: { 'Content-Type': logo.mime, 'Cache-Control': 'public, max-age=60', 'Content-Security-Policy': "default-src 'none'" },
  });
}
