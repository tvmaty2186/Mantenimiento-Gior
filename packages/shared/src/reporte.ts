/**
 * Reporte guiado de un problema desde el portal del local (ADR 131).
 * El encargado contesta con toques; el coordinador recibe lo que necesita para saber qué pasó y a quién mandar.
 * Los valores tienen que coincidir con los `check` de `public.tickets` (migración 20261219001300).
 */

export const SINTOMAS = [
  'no_prende',
  'no_enfria',
  'no_calienta',
  'hace_ruido',
  'pierde_agua',
  'huele_raro',
  'salta_termica',
  'se_rompio',
  'otro',
] as const;
export type Sintoma = (typeof SINTOMAS)[number];

export const PELIGROS = ['olor_gas', 'chispas_humo', 'agua_electricidad', 'persona_lastimada'] as const;
export type Peligro = (typeof PELIGROS)[number];

export const FUNCIONA = ['si', 'a_medias', 'no'] as const;
export type Funciona = (typeof FUNCIONA)[number];

export const AFECTA_VENTA = ['no', 'un_poco', 'paro_sector'] as const;
export type AfectaVenta = (typeof AFECTA_VENTA)[number];

export const DESDE_CUANDO = ['hoy', 'ayer', 'dias'] as const;
export type DesdeCuando = (typeof DESDE_CUANDO)[number];

export const HORARIO_ACCESO = ['cuando_quiera', 'antes_abrir', 'despues_cerrar', 'otro'] as const;
export type HorarioAcceso = (typeof HORARIO_ACCESO)[number];

/** Lo que contó el local al reportar. */
export interface ReporteLocal {
  sintomas: Sintoma[];
  peligros: Peligro[];
  funciona: Funciona | null;
  afectaVenta: AfectaVenta | null;
  desde: DesdeCuando | null;
  horario: HorarioAcceso | null;
  horarioDetalle: string | null;
  contactoNombre: string | null;
  contactoTelefono: string | null;
}

export type UrgenciaReporte = 'baja' | 'media' | 'alta' | 'urgente';

/**
 * Urgencia que sale de las respuestas (el coordinador la puede cambiar):
 * peligro o un sector parado → urgente; no funciona y afecta la venta → alta;
 * no funciona o afecta un poco → media; el resto → baja.
 */
export function urgenciaDelReporte(r: Pick<ReporteLocal, 'peligros' | 'funciona' | 'afectaVenta'>): UrgenciaReporte {
  if (r.peligros.length > 0 || r.afectaVenta === 'paro_sector') return 'urgente';
  if (r.funciona === 'no' && r.afectaVenta === 'un_poco') return 'alta';
  if (r.funciona === 'no' || r.afectaVenta === 'un_poco') return 'media';
  return 'baja';
}

/** Arma el título del pedido: "Heladera 2 – No enfría, Pierde agua" (hasta 120 caracteres). */
export function tituloDelReporte(objeto: string, sintomas: string[]): string {
  const base = objeto.trim();
  const texto = sintomas.length ? `${base} – ${sintomas.join(', ')}` : base;
  return texto.length <= 120 ? texto : `${texto.slice(0, 119).trimEnd()}…`;
}

/** Teléfono escrito a mano: dígitos, espacios, +, guiones y paréntesis (entre 6 y 40 caracteres). */
export function telefonoValido(texto: string): boolean {
  const t = texto.trim();
  return /^[+(\d][\d\s()-]{5,39}$/.test(t) && (t.match(/\d/g)?.length ?? 0) >= 6;
}
