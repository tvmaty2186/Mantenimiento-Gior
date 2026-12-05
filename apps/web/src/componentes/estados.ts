import type { TonoEstado } from '@gior/ui';
import { textos } from '@gior/ui/textos';
import type { EstadoEquipo, EstadoFormulario, EstadoUbicacion } from '@/lib/datos/tipos';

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

export const fechaCorta = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-AR') : '';
