import type { EstadoOrden, EstadoTicket, FiltroOrdenes, FiltroTickets, OrdenResumen, Repositorio, TicketResumen } from './datos/tipos';

/**
 * Qué pedirle a la base (ADR 186): lo que sigue vivo es poco y no crece con los años; lo cerrado se pide por fechas.
 * Ninguna pantalla trae toda la historia.
 */
export const OT_ABIERTAS: readonly EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
/** Abiertas más las terminadas que esperan validación. */
export const OT_VIVAS: readonly EstadoOrden[] = [...OT_ABIERTAS, 'finalizada'];
export const TICKETS_PENDIENTES: readonly EstadoTicket[] = ['abierto', 'en_revision'];
export const TICKETS_TERMINADOS: readonly EstadoTicket[] = ['cerrado', 'rechazado', 'unido'];
export const TICKETS_VIVOS: readonly EstadoTicket[] = ['abierto', 'en_revision', 'convertido_en_ot', 'resuelto'];

/** Junta varias tandas sin repetir, de la más nueva a la más vieja. */
export function juntar<T extends { id: string; numero: number }>(...tandas: T[][]): T[] {
  return [...new Map(tandas.flat().map((x) => [x.id, x])).values()].sort((a, b) => b.numero - a.numero);
}

/** Las OT vivas de hoy más todas las creadas en el período: lo que necesitan los indicadores. */
export async function ordenesDeHoyYPeriodo(repo: Repositorio, empresaId: string, p: { desdeIso: string; hastaIso: string }, filtro: FiltroOrdenes = {}): Promise<OrdenResumen[]> {
  return juntar(
    ...(await Promise.all([
      repo.ordenes(empresaId, { ...filtro, estados: OT_VIVAS }),
      repo.ordenes(empresaId, { ...filtro, creadasDesde: p.desdeIso, creadasHasta: p.hastaIso }),
    ])),
  );
}

/** Los tickets sin resolver de hoy más todos los creados en el período. */
export async function ticketsDeHoyYPeriodo(repo: Repositorio, empresaId: string, p: { desdeIso: string; hastaIso: string }, filtro: FiltroTickets = {}): Promise<TicketResumen[]> {
  return juntar(
    ...(await Promise.all([
      repo.tickets(empresaId, { ...filtro, estados: TICKETS_PENDIENTES }),
      repo.tickets(empresaId, { ...filtro, creadosDesde: p.desdeIso, creadosHasta: p.hastaIso }),
    ])),
  );
}
