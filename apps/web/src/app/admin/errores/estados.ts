import { textos, type TonoEstado } from '@gior/ui';
import type { EstadoErrorSistema } from '@/lib/datos/tipos';
import type { OrigenError } from '@gior/shared';

export const ESTADO_ERROR: Record<EstadoErrorSistema, { tono: TonoEstado; texto: string }> = {
  nuevo: { tono: 'peligro', texto: textos.estados.errNuevo },
  revisando: { tono: 'alerta', texto: textos.estados.errRevisando },
  resuelto: { tono: 'exito', texto: textos.estados.errResuelto },
  ignorado: { tono: 'neutro', texto: textos.estados.errIgnorado },
};

export const ORIGEN_ERROR: Record<OrigenError, string> = {
  panel: textos.estados.origenPanel,
  app: textos.estados.origenApp,
  servidor: textos.estados.origenServidor,
};

/** Dirección del issue en el repositorio donde se arreglan los errores (ADR 064). */
export const urlIssue = (n: number) => `https://github.com/tvmaty2186/mantenimiento-gior/issues/${n}`;

/**
 * Título corto en castellano para un error crudo (informe de prueba del 15/12: "la descripción es el error crudo en
 * inglés"). El mensaje original se sigue viendo adentro.
 */
export function tituloError(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes('permission denied') || m.includes('42501')) return 'Faltó permiso para leer o guardar datos';
  if (m.includes('react error #441') || m.includes('server components render')) return 'Falló una pantalla del panel';
  if (m.includes('minified react error')) return 'Falló una parte de la pantalla';
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('timeout')) return 'Se cortó la conexión';
  if (m.includes('pgrst') || m.includes('relationship')) return 'Falló una consulta a la base';
  if (m.includes('expoupdates') || m.includes('update')) return 'Falló la búsqueda de actualizaciones';
  if (m.includes('notifications')) return 'Falló un aviso al celular';
  const corto = mensaje.replace(/\s+/g, ' ').trim();
  return corto.length > 80 ? `${corto.slice(0, 77)}…` : corto;
}
