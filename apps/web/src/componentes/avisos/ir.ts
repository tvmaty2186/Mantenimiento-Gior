import 'server-only';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { destinoAviso, usaPortalLocal } from '@/lib/portal';
import { unirRepetidos } from '@/lib/avisos-lista';

/**
 * Marca el aviso como leído y lleva a lo que avisa. Quien usa el portal del encargado va a sus pantallas
 * (también si llega desde un aviso del celular, que abre /admin/avisos/ir – ADR 125).
 */
export async function irAlAviso(id: string): Promise<Response> {
  const { empresa, permisos } = await contexto();
  const portal = usaPortalLocal(permisos);
  let destino = portal ? '/local/avisos' : '/admin/avisos';
  if (empresa) {
    const repo = await repositorio();
    // Los dos grupos: cada uno trae sus 100 más nuevos (ADR 158).
    const [hacer, saber] = await Promise.all([repo.notificaciones(empresa.id, 'hacer'), repo.notificaciones(empresa.id, 'saber')]);
    const aviso = unirRepetidos([...hacer, ...saber]).find((n) => n.id === id || n.juntos.includes(id));
    if (aviso) {
      // Con él, los que decían lo mismo y no se mostraron (ADR 182).
      await repo.leerNotificaciones(empresa.id, [aviso.id, ...aviso.juntos]);
      const otDelAviso = portal ? /^\/admin\/ordenes\/([^/?#]+)/.exec(aviso.enlace ?? '')?.[1] : undefined;
      const tickets = otDelAviso ? await repo.tickets(empresa.id, { otId: otDelAviso }).catch(() => []) : [];
      destino = destinoAviso(aviso.enlace, portal, (otId) => tickets.find((t) => t.otId === otId)?.id ?? null);
    }
  }
  // Redirección relativa: se queda en el mismo dominio (y con la misma sesión) que el pedido.
  return new Response(null, { status: 303, headers: { Location: destino } });
}
