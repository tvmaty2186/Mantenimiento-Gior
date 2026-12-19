import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { CABECERA_RUTA } from '@/lib/portal';

/**
 * Renueva la sesión de Supabase en cada pedido (escribe las cookies actualizadas).
 * En modo demostración no hace nada.
 */
export async function proxy(request: NextRequest) {
  // La ruta pedida, para que el panel mande al encargado a la misma pantalla del portal (ADR 134).
  request.headers.set(CABECERA_RUTA, request.nextUrl.pathname);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.GIOR_MODO_DEMO === '1' || !url || !clave) return NextResponse.next({ request });

  let respuesta = NextResponse.next({ request });
  const sb = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });
  // Renueva el token si venció; getClaims lo verifica sin un viaje a Auth en cada pedido (ADR 100).
  await sb.auth.getClaims();
  return respuesta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2?)$).*)'],
};
