import 'server-only';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { destinoAviso, usaPortalLocal } from '@/lib/portal';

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
    const aviso = [...hacer, ...saber].find((n) => n.id === id);
    if (aviso) {
      await repo.leerNotificaciones(empresa.id, [aviso.id]);
      const tickets = portal && aviso.enlace?.startsWith('/admin/ordenes/') ? await repo.tickets(empresa.id) : [];
      destino = destinoAviso(aviso.enlace, portal, (otId) => tickets.find((t) => t.otId === otId)?.id ?? null);
    }
  }
  // Redirección relativa: se queda en el mismo dominio (y con la misma sesión) que el pedido.
  return new Response(null, { status: 303, headers: { Location: destino } });
}
