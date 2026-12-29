import { unstable_isUnrecognizedActionError } from 'next/navigation';

/** Aviso interno: el servidor ya tiene otra versión. Lo escucha Actualizaciones, que muestra "Actualizar ahora". */
export const EVENTO_VERSION_VIEJA = 'gior:version-vieja';

/** La pantalla quedó de una versión anterior y el servidor no reconoce lo que se quiso guardar (ADR 168). */
export function esVersionVieja(e: unknown): boolean {
  return unstable_isUnrecognizedActionError(e);
}
