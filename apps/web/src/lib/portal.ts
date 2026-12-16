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
 * Adónde va el encargado cuando un aviso o un enlace apunta a una pantalla del panel (ADR 110): los tickets y las
 * OT tienen su vista en el portal, así no cae en la ficha completa de administración.
 */
export function rutaEnPortal(enlace: string): string {
  const m = /^\/admin\/(tickets|ordenes)\/([A-Za-z0-9_-]+)(?:[/?#].*)?$/.exec(enlace);
  if (!m || ['nuevo', 'nueva'].includes(m[2]!)) return enlace;
  return `/local/${m[1]}/${m[2]}`;
}
