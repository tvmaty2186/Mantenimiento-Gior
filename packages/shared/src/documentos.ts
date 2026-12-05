/** Documentos con vencimiento (ADR 022). El estado se calcula, no se guarda. */

export const CATEGORIAS_DOCUMENTO = [
  'habilitacion', 'certificado', 'seguro', 'contrato', 'manual', 'garantia', 'plano', 'otro',
] as const;
export type CategoriaDocumento = (typeof CATEGORIAS_DOCUMENTO)[number];

export const ESTADOS_DOCUMENTO = ['vencido', 'por_vencer', 'vigente', 'sin_vencimiento'] as const;
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number];

const DIA_MS = 24 * 3600_000;

/** Días desde `hoy` hasta `venceEn` (fechas AAAA-MM-DD). Negativo si ya venció. */
export function diasParaVencer(venceEn: string, hoy: string): number {
  return Math.round((Date.parse(`${venceEn}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / DIA_MS);
}

/**
 * Vencido: la fecha ya pasó (el día del vencimiento todavía vale).
 * Por vencer: faltan `avisoDias` o menos. Vigente: falta más. Sin vencimiento: no tiene fecha.
 */
export function estadoDocumento(venceEn: string | null, avisoDias: number, hoy: string): EstadoDocumento {
  if (!venceEn) return 'sin_vencimiento';
  const dias = diasParaVencer(venceEn, hoy);
  if (dias < 0) return 'vencido';
  if (dias <= avisoDias) return 'por_vencer';
  return 'vigente';
}
