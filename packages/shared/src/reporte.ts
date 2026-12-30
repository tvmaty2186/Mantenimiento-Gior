/**
 * Reporte de un problema desde el portal del local. Desde el ADR 157 el encargado elige equipo, especialidad y
 * prioridad y escribe qué pasa. Las opciones de acá abajo (ADR 131) quedan para mostrar los pedidos anteriores.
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

/** Prioridad del pedido (ADR 157). Desde el ADR 181 sale de las respuestas del local; el coordinador la puede cambiar. */
export const PRIORIDADES_REPORTE = ['baja', 'media', 'alta', 'urgente'] as const;
export type PrioridadReporte = (typeof PRIORIDADES_REPORTE)[number];

/**
 * Prioridad que sale de lo que contestó el local (ADR 181): con peligro, urgente; si no funciona o paró un sector,
 * alta; a medias o afecta un poco, media; si funciona y no afecta la venta, baja. Sin respuestas, media.
 */
export function prioridadDelReporte(r: { funciona: Funciona | null; hayPeligro: boolean; afectaVenta: AfectaVenta | null }): PrioridadReporte {
  if (r.hayPeligro) return 'urgente';
  if (r.funciona === 'no' || r.afectaVenta === 'paro_sector') return 'alta';
  if (r.funciona === 'a_medias' || r.afectaVenta === 'un_poco') return 'media';
  if (r.funciona === 'si' || r.afectaVenta === 'no') return 'baja';
  return 'media';
}

const normalizar = (t: string) => t.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

/** Primera letra en minúscula si la palabra no es una sigla ("No enfría" → "no enfría"; "LED" queda). */
function minusculaInicial(t: string): string {
  const palabra = t.split(' ')[0] ?? '';
  if (palabra.length > 1 && palabra === palabra.toLocaleUpperCase('es')) return t;
  return t.charAt(0).toLocaleLowerCase('es') + t.slice(1);
}

function recortar(texto: string, max: number): string {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max - 1);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max / 2 ? corte.slice(0, espacio) : corte).replace(/[\s.,;:–-]+$/, '')}…`;
}

/**
 * Título del pedido con lo que escribió el local: "Heladera 2 – No enfría desde anoche" (hasta 120 caracteres).
 * `objeto` es el equipo, lo que escribió a mano o la especialidad; vacío si no dijo ninguno.
 */
export function tituloDelReporte(objeto: string, descripcion: string): string {
  const renglon = descripcion.trim().split(/\r?\n/)[0]!.trim().replace(/\s+/g, ' ');
  const base = recortar(objeto.trim(), 60);
  // Si lo que escribió ya nombra el equipo, no se repite (ADR 181): "La freidora no calienta", no "Freidora – La freidora…".
  if (!base || normalizar(renglon).includes(normalizar(objeto))) return recortar(renglon, 80);
  return `${base} – ${recortar(minusculaInicial(renglon), 57)}`;
}

/** Teléfono escrito a mano: dígitos, espacios, +, guiones y paréntesis (entre 6 y 40 caracteres). */
export function telefonoValido(texto: string): boolean {
  const t = texto.trim();
  return /^[+(\d][\d\s()-]{5,39}$/.test(t) && (t.match(/\d/g)?.length ?? 0) >= 6;
}
