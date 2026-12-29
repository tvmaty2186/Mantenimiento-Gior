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

/**
 * ¿La persona es técnico y trabaja solo desde la app (ADR 136)? Ejecuta y ve solo sus propias OT y no gestiona
 * pedidos, OT ni roles. El supervisor regional (ejecuta en sus locales y hace recorridas) y el coordinador no entran acá.
 */
export function usaSoloApp(permisos: PermisosEfectivos): boolean {
  return (
    puede(permisos, 'ordenes.ejecutar') &&
    !puede(permisos, 'ordenes.ejecutar', 'locales_asignados') &&
    !puede(permisos, 'ordenes.ver', 'locales_asignados') &&
    !puede(permisos, 'tickets.gestionar') &&
    !puede(permisos, 'ordenes.crear') &&
    !puede(permisos, 'roles.administrar')
  );
}

/**
 * Solo en modo demo (ADR 136): las pruebas de punta a punta entran como técnico en la web para recorrer las reglas de
 * sus pantallas (que en producción usa desde la app). En producción no existe: el técnico va a "Entrá desde la app".
 */
export const COOKIE_PRUEBAS_TECNICO_WEB = 'gior_pruebas_tecnico_web';

/** Cabecera con la ruta pedida, que escribe `proxy.ts` (ADR 134). */
export const CABECERA_RUTA = 'x-gior-ruta';

/**
 * El encargado solo entra al portal (ADR 134): si abre una dirección del panel, va a la misma pantalla del portal
 * cuando existe (pedido, avisos, mi legajo) y si no, al inicio del portal.
 */
export function rutaDelPortal(ruta: string | null | undefined): string {
  const r = ruta ?? '';
  if (/^\/admin\/tickets\/nuevo\/?$/.test(r)) return '/local/nuevo';
  const ticket = /^\/admin\/tickets\/([A-Za-z0-9_-]+)\/?$/.exec(r);
  if (ticket) return `/local/tickets/${ticket[1]}`;
  if (/^\/admin\/avisos\/configurar\/?$/.test(r)) return '/local/avisos/configurar';
  if (/^\/admin\/avisos\/?$/.test(r)) return '/local/avisos';
  if (/^\/admin\/mi-legajo\/?$/.test(r)) return '/local/mi-legajo';
  if (/^\/admin\/ayuda(\/|$)/.test(r)) return '/local/ayuda';
  return '/local';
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

/** Cookie con el local elegido en el portal (ADR 128): quien tiene varios locales ve uno por vez. */
export const COOKIE_LOCAL_PORTAL = 'gior_local_portal';

/** El local que muestra el portal: el elegido si sigue siendo suyo; si no, el primero por nombre. */
export function localDelPortal<T extends { id: string; nombre: string; activo: boolean }>(locales: T[], elegido: string | undefined): T | null {
  const activos = locales.filter((l) => l.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return activos.find((l) => l.id === elegido) ?? activos[0] ?? null;
}

/** "1 abierto" / "3 abiertos": elige el texto según la cantidad y pone el número. */
export function cantidad(n: number, uno: string, varios: string): string {
  return n === 1 ? uno : varios.replace('{n}', String(n));
}

