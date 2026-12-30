import 'server-only';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { repositorio, type Repositorio, type TicketResumen } from '@/lib/datos';
import type { VisitaPedido } from '@/lib/datos/tipos';
import { estadoDelPedido, type EstadoPedido } from '@/lib/portal-pedido';
import { contexto } from '@/lib/contexto';
import { COOKIE_LOCAL_PORTAL, localDelPortal } from '@/lib/portal';

export const TERMINADOS = ['cerrado', 'rechazado', 'unido'];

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

/** Un pedido del portal con su estado en palabras del encargado y quién va (ADR 181). */
export interface PedidoPortal {
  ticket: TicketResumen;
  estado: EstadoPedido;
  visita: VisitaPedido | null;
}

/**
 * Le pone a cada pedido su estado y la frase de qué está pasando (ADR 181). Solo consulta técnico, día y firma de
 * los que pasaron a los técnicos y no terminaron (los terminados no lo necesitan).
 */
export async function conEstado(repo: Repositorio, empresaId: string, tickets: TicketResumen[], ahora = new Date()): Promise<PedidoPortal[]> {
  return Promise.all(
    tickets.map(async (t) => {
      const conTecnicos = !!t.otId && (t.estado === 'convertido_en_ot' || t.estado === 'resuelto');
      const [visita, ot, firmas] = conTecnicos
        ? await Promise.all([repo.visitaDelPedido(empresaId, t.id), repo.otParaConformidad(empresaId, t.otId!), repo.conformidades(empresaId, t.otId!)])
        : [null, null, []];
      const ultima = firmas[0];
      const estado = estadoDelPedido(
        { estado: t.estado, visita, puedeFirmar: !!ot?.puedeFirmar, firma: ultima ? { conforme: ultima.conforme } : null },
        ahora,
      );
      return { ticket: t, estado, visita };
    }),
  );
}

/** Pedidos del local: los que esperan la firma, los abiertos y los terminados (del más nuevo al más viejo). */
export async function pedidosDelLocal(repo: Repositorio, empresaId: string, localId: string | null) {
  const tickets = (await repo.tickets(empresaId)).filter((t) => !localId || t.localId === localId);
  const recientes = (a: TicketResumen, b: TicketResumen) => b.creadoEn.localeCompare(a.creadoEn);
  const abiertos = await conEstado(repo, empresaId, tickets.filter((t) => !TERMINADOS.includes(t.estado)).sort(recientes));
  // Para firmar: el técnico terminó y nadie del local firmó (ADR 181). Mientras trabaja, sigue en Abiertos.
  return {
    paraFirmar: abiertos.filter((p) => p.estado.estado === 'firmar'),
    abiertos: abiertos.filter((p) => p.estado.estado !== 'firmar'),
    terminados: await conEstado(repo, empresaId, tickets.filter((t) => TERMINADOS.includes(t.estado)).sort(recientes)),
  };
}
