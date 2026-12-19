import { puede, type PermisosEfectivos } from '@gior/shared';

/** Fotos que se pueden mandar con un pedido desde el portal (ADR 068). */
export const MAX_FOTOS_REPORTE = 3;

/**
 * ¿La persona entra al portal del local (ADR 068)? Quien reporta problemas de sus locales
 * pero no gestiona tickets ni trabaja OTs (encargados y gerentes de local).
 */
export function usaPortalLocal(permisos: PermisosEfectivos): boolean {
  return (
    puede(permisos, 'tickets.crear', 'locales_asignados') &&
    !puede(permisos, 'tickets.gestionar', 'locales_asignados') &&
    !puede(permisos, 'ordenes.ejecutar')
  );
}

/** Pedidos terminados que se muestran por página en el portal (ADR 125). */
export const TERMINADOS_POR_PAGINA = 20;

/**
 * Adónde lleva un aviso (ADR 125). En el panel, solo a pantallas del panel. En el portal del encargado, los avisos
 * de un ticket abren el pedido y los de una OT abren el pedido de esa OT (el encargado no ve las OT).
 */
export function destinoAviso(
  enlace: string | null,
  portal: boolean,
  ticketDeOt: (otId: string) => string | null = () => null,
): string {
  const valido = !!enlace && /^\/admin\/[A-Za-z0-9/_?=&%.-]*$/.test(enlace);
  if (!portal) return valido ? enlace : '/admin/avisos';
  if (!valido) return '/local/avisos';
  const ticket = /^\/admin\/tickets\/([A-Za-z0-9_-]+)$/.exec(enlace);
  if (ticket) return `/local/tickets/${ticket[1]}`;
  const ot = /^\/admin\/ordenes\/([A-Za-z0-9_-]+)$/.exec(enlace);
  const deOt = ot ? ticketDeOt(ot[1]!) : null;
  return deOt ? `/local/tickets/${deOt}` : '/local';
}

/** Busca en los pedidos terminados por título, código, local o equipo (sin importar tildes ni mayúsculas). */
export function coincideBusqueda(textos: Array<string | null | undefined>, busqueda: string): boolean {
  const normal = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const palabras = normal(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const todo = normal(textos.filter(Boolean).join(' '));
  return palabras.every((p) => todo.includes(p));
}
