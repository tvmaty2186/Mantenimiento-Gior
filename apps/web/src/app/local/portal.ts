import 'server-only';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { repositorio, type Repositorio, type TicketResumen } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { COOKIE_LOCAL_PORTAL, localDelPortal } from '@/lib/portal';

const TERMINADOS = ['cerrado', 'rechazado', 'unido'];

/**
 * Lo que necesita cada pantalla del portal (ADR 128): la empresa, el repositorio y el local elegido.
 * Quien tiene varios locales ve uno por vez (Cambiar local); con uno solo, siempre ese.
 */
export async function datosPortal() {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const [locales, almacen] = await Promise.all([repo.locales(empresa.id), cookies()]);
  const activos = locales.filter((l) => l.activo);
  const local = localDelPortal(activos, almacen.get(COOKIE_LOCAL_PORTAL)?.value);
  return { empresa, permisos, sesion, repo, locales: activos, local, variosLocales: activos.length > 1 };
}

/** Pedidos del local: los que esperan la firma, los abiertos y los terminados (del más nuevo al más viejo). */
export async function pedidosDelLocal(repo: Repositorio, empresaId: string, localId: string | null) {
  const tickets = (await repo.tickets(empresaId)).filter((t) => !localId || t.localId === localId);
  // Tickets con OT terminada que esperan la firma del local (una vez firmada, se puede volver a firmar desde el pedido).
  const conOt = tickets.filter((t) => t.otId && t.estado === 'convertido_en_ot');
  const [ots, firmas] = await Promise.all([
    Promise.all(conOt.map((t) => repo.otParaConformidad(empresaId, t.otId!))),
    Promise.all(conOt.map((t) => repo.conformidades(empresaId, t.otId!))),
  ]);
  const paraFirmar = conOt.filter((_, i) => ots[i]?.puedeFirmar && firmas[i]!.length === 0);
  const firmar = new Set(paraFirmar.map((t) => t.id));
  const recientes = (a: TicketResumen, b: TicketResumen) => b.creadoEn.localeCompare(a.creadoEn);
  return {
    paraFirmar: paraFirmar.sort(recientes),
    abiertos: tickets.filter((t) => !firmar.has(t.id) && !TERMINADOS.includes(t.estado)).sort(recientes),
    terminados: tickets.filter((t) => TERMINADOS.includes(t.estado)).sort(recientes),
  };
}
