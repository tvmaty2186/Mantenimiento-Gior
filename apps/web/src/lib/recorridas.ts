import type { Orden } from '@/lib/datos';

/** Recorrida en curso con todos sus formularios enviados: solo falta terminarla (ADR 158). */
export function puedeTerminarRecorrida(
  orden: Pick<Orden, 'origen' | 'estado' | 'asignados'>,
  usuarioId: string,
  respuestas: Array<{ estado: string } | null>,
): boolean {
  return (
    orden.origen === 'recorrida' &&
    orden.estado === 'en_curso' &&
    orden.asignados.some((a) => a.id === usuarioId) &&
    respuestas.length > 0 &&
    respuestas.every((r) => r?.estado === 'enviada')
  );
}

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
