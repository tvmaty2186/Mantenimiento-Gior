import type { NextRequest } from 'next/server';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { rutaEnPortal, usaPortalLocal } from '@/lib/portal';

/** Marca el aviso como leído y lleva a lo que avisa (solo enlaces dentro del panel). */
export async function GET(_pedido: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos } = await contexto();
  let destino = '/admin/avisos';
  if (empresa) {
    const repo = await repositorio();
    const aviso = (await repo.notificaciones(empresa.id)).find((n) => n.id === id);
    if (aviso) {
      await repo.leerNotificaciones(empresa.id, [aviso.id]);
      if (aviso.enlace && /^\/admin\/[A-Za-z0-9/_?=&%.-]*$/.test(aviso.enlace)) destino = usaPortalLocal(permisos) ? rutaEnPortal(aviso.enlace) : aviso.enlace;
    }
  }
  // Redirección relativa: se queda en el mismo dominio (y con la misma sesión) que el pedido.
  return new Response(null, { status: 303, headers: { Location: destino } });
}
