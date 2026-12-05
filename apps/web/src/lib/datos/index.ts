import 'server-only';
import type { Repositorio } from './tipos';

export * from './tipos';

export function modoDemo(): boolean {
  return process.env.GIOR_MODO_DEMO === '1';
}

/** Devuelve el repositorio según la configuración. El modo demostración nunca corre en producción. */
export async function repositorio(): Promise<Repositorio> {
  if (modoDemo()) {
    if (process.env.VERCEL_ENV === 'production') {
      throw new Error('El modo demostración no se puede usar en producción.');
    }
    return (await import('./demo')).repositorioDemo;
  }
  return (await import('./supabase')).repositorioSupabase;
}
