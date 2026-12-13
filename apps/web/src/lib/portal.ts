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
