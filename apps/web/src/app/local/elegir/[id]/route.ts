import { cookies } from 'next/headers';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { COOKIE_LOCAL_PORTAL } from '@/lib/portal';

/**
 * Elige el local que muestra el portal (ADR 128) y vuelve al inicio. Solo uno de los suyos y activo; si no, no cambia
 * nada. Es una preferencia de este navegador: no cambia datos. La vuelta es relativa para no cambiar de dirección
 * (detrás de un proxy, la dirección que ve el servidor puede no ser la del navegador).
 */
export async function GET(_peticion: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa } = await contexto();
  if (empresa) {
    const repo = await repositorio();
    const local = (await repo.locales(empresa.id)).find((l) => l.id === id && l.activo);
    if (local) {
      (await cookies()).set(COOKIE_LOCAL_PORTAL, local.id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
    }
  }
  return new Response(null, { status: 303, headers: { Location: '/local' } });
}
