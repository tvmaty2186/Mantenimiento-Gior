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
