import type { Orden } from '@/lib/datos';

/** ¿Puede esta persona eliminar la recorrida? Lo mismo controla public.eliminar_recorrida (ADR 115). */
export function puedeEliminarRecorrida(
  orden: Pick<Orden, 'origen' | 'creadoPor' | 'estado'>,
  usuarioId: string,
  algunaEnviada: boolean,
): boolean {
  return (
    orden.origen === 'recorrida' &&
    orden.creadoPor === usuarioId &&
    ['nueva', 'asignada', 'en_curso', 'pausada'].includes(orden.estado) &&
    !algunaEnviada
  );
}
