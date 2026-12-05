import type { TonoEstado } from '@gior/ui';
import { textos } from '@gior/ui/textos';
import type { EstadoEquipo, EstadoFormulario, EstadoOrden, EstadoUbicacion, PrioridadOrden } from '@/lib/datos/tipos';

/** Estado = color + ícono + texto (doc 11): un solo lugar para que todas las pantallas coincidan. */
export const ESTADO_UBICACION: Record<EstadoUbicacion, { tono: TonoEstado; texto: string }> = {
  sin_ubicacion: { tono: 'neutro', texto: textos.estados.sinUbicacion },
  provisoria: { tono: 'alerta', texto: textos.estados.provisoria },
  validada: { tono: 'exito', texto: textos.estados.validada },
};

export const ESTADO_EQUIPO: Record<EstadoEquipo, { tono: TonoEstado; texto: string }> = {
  operativo: { tono: 'exito', texto: textos.estados.operativo },
  con_falla: { tono: 'alerta', texto: textos.estados.conFalla },
  fuera_de_servicio: { tono: 'peligro', texto: textos.estados.fueraDeServicio },
  de_baja: { tono: 'neutro', texto: textos.estados.deBaja },
};

export const ESTADO_FORMULARIO: Record<EstadoFormulario, { tono: TonoEstado; texto: string }> = {
  borrador: { tono: 'neutro', texto: textos.estados.borrador },
  publicado: { tono: 'exito', texto: textos.estados.publicado },
  archivado: { tono: 'alerta', texto: textos.estados.archivado },
};

export const ESTADO_ORDEN: Record<EstadoOrden, { tono: TonoEstado; texto: string }> = {
  nueva: { tono: 'info', texto: textos.estados.nueva },
  asignada: { tono: 'info', texto: textos.estados.asignada },
  en_curso: { tono: 'alerta', texto: textos.estados.enCurso },
  pausada: { tono: 'alerta', texto: textos.estados.pausada },
  finalizada: { tono: 'exito', texto: textos.estados.finalizada },
  validada: { tono: 'exito', texto: textos.estados.validada },
  devuelta: { tono: 'peligro', texto: textos.estados.devuelta },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

export const PRIORIDAD_ORDEN: Record<PrioridadOrden, { tono: TonoEstado; texto: string }> = {
  baja: { tono: 'neutro', texto: textos.estados.baja },
  media: { tono: 'info', texto: textos.estados.media },
  alta: { tono: 'alerta', texto: textos.estados.alta },
  urgente: { tono: 'peligro', texto: textos.estados.urgente },
};

/** OT-000001 */
export const codigoOrden = (numero: number) => `OT-${String(numero).padStart(6, '0')}`;

export const fechaCorta = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-AR') : '';
