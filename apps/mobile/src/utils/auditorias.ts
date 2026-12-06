import { textos } from '@gior/ui/textos';
import type { Tono } from '@/theme';

/** Auditorías de herramientas en la app (ADR 041 y 063). */
export type EstadoRespuestaAud = 'pendiente' | 'enviada' | 'revisada';
export type EstadoHerr = 'bien' | 'danada' | 'incompleta';
export type SituacionHerr = 'la_tengo' | 'perdida' | 'prestada';

export interface AuditoriaApp {
  id: string;
  tipo: 'inicial' | 'control';
  mensaje: string | null;
  venceEn: string;
  estado: EstadoRespuestaAud;
  total: number;
  completas: number;
}

export interface ItemAuditoriaApp {
  id: string;
  descripcion: string;
  esNueva: boolean;
  modalidad: 'asignacion' | 'prestamo' | null;
  estado: EstadoHerr | null;
  situacion: SituacionHerr | null;
  prestadaA: string | null;
  fotoId: string | null;
  version: number;
}

export const ESTADO_AUDITORIA: Record<EstadoRespuestaAud, { tono: Tono; texto: string }> = {
  pendiente: { tono: 'info', texto: textos.estados.audPendiente },
  enviada: { tono: 'alerta', texto: textos.estados.audEnviada },
  revisada: { tono: 'exito', texto: textos.estados.audRevisada },
};

export const ESTADO_HERR: Record<EstadoHerr, string> = {
  bien: textos.estados.herrBien,
  danada: textos.estados.herrDanada,
  incompleta: textos.estados.herrIncompleta,
};

export const SITUACION_HERR: Record<SituacionHerr, string> = {
  la_tengo: textos.estados.laTengo,
  perdida: textos.estados.laPerdi,
  prestada: textos.estados.laPreste,
};

/** Primero las que hay que responder (la que vence antes arriba); después las demás, de la más nueva a la más vieja. */
export function ordenarAuditorias(lista: AuditoriaApp[]): AuditoriaApp[] {
  return [...lista].sort((a, b) => {
    const pa = a.estado === 'pendiente' ? 0 : 1;
    const pb = b.estado === 'pendiente' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return pa === 0 ? a.venceEn.localeCompare(b.venceEn) : b.venceEn.localeCompare(a.venceEn);
  });
}

export const vencida = (a: Pick<AuditoriaApp, 'estado' | 'venceEn'>, ahora: Date) =>
  a.estado === 'pendiente' && Date.parse(a.venceEn) < ahora.getTime();

/** Mismas reglas que responder_item_auditoria en la base: devuelve los errores por campo (vacío = se puede guardar). */
export function validarItem(d: {
  estado: EstadoHerr | null;
  situacion: SituacionHerr | null;
  prestadaA: string | null;
  tieneFoto: boolean;
}): Partial<Record<'estado' | 'situacion' | 'prestadaA' | 'foto', string>> {
  const e: Partial<Record<'estado' | 'situacion' | 'prestadaA' | 'foto', string>> = {};
  if (!d.estado) e.estado = textos.mensajes.audElegiEstado;
  if (!d.situacion) e.situacion = textos.mensajes.audElegiSituacion;
  if (d.situacion === 'prestada' && !d.prestadaA) e.prestadaA = textos.mensajes.audElegiTecnico;
  if (d.situacion !== 'perdida' && !d.tieneFoto) e.foto = textos.mensajes.audSacaFoto;
  return e;
}
