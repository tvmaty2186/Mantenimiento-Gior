import { HACE_FALTA, type HaceFalta, type ProblemaReportado } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Tono } from '@/theme';

const T = textos.problemas;

/** Qué hace falta para resolverlo, en el orden en que se ofrece (ADR 202). */
export const OPCIONES_HACE_FALTA: { id: HaceFalta; texto: string }[] = HACE_FALTA.map((id) => ({ id, texto: T[`hace_${id}`] }));

/** Cómo va un problema, dicho para el técnico que lo reportó. */
export const ESTADO_PROBLEMA: Record<string, { tono: Tono; texto: string }> = {
  abierto: { tono: 'alerta', texto: T.estAbierto },
  en_revision: { tono: 'info', texto: T.estEnRevision },
  convertido_en_ot: { tono: 'info', texto: T.estConOt },
  resuelto: { tono: 'exito', texto: T.estResuelto },
  cerrado: { tono: 'exito', texto: T.estResuelto },
  rechazado: { tono: 'neutro', texto: T.estNoSeHace },
  unido: { tono: 'neutro', texto: T.estUnido },
};
export const estadoProblema = (p: Pick<ProblemaReportado, 'estado'>) => ESTADO_PROBLEMA[p.estado] ?? { tono: 'neutro' as const, texto: p.estado };

export interface ProblemaEscrito {
  localId: string | null;
  otId: string | null;
  descripcion: string;
  haceFalta: HaceFalta | null;
}

/** Lo que falta completar antes de mandarlo, como lo controla public.reportar_problema(). */
export function faltaEnProblema(p: ProblemaEscrito): { local?: string; descripcion?: string; haceFalta?: string } {
  return {
    ...(p.localId || p.otId ? {} : { local: T.faltaLocal }),
    ...(p.descripcion.trim().length >= 3 ? {} : { descripcion: T.faltaQuePasa }),
    ...(p.haceFalta ? {} : { haceFalta: T.faltaHace }),
  };
}

/** Lo que se dice al volver de reportar. */
export const mensajeProblema = (como: string) => (como === 'cola' ? T.guardado : como === 'sinFotos' ? T.fotosNoSubieron : T.enviado);

/** "29/12", en la hora de Argentina. */
export function diaMes(iso: string): string {
  const d = new Date(Date.parse(iso) - 3 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
}

/** TK-000012 */
export const codigoTicket = (numero: number) => `TK-${String(numero).padStart(6, '0')}`;
