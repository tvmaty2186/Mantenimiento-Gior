import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export function configSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) {
    throw new Error(
      'Falta configurar Supabase: completá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (ver apps/web/.env.example).',
    );
  }
  return { url, clave };
}

/** Cliente de Supabase con la sesión del usuario (nunca la clave de servicio). */
export async function clienteServidor() {
  const { url, clave } = configSupabase();
  const almacen = await cookies();
  return createServerClient(url, clave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // En componentes de servidor no se pueden escribir cookies; lo hace el proxy.
        }
      },
    },
  });
}
