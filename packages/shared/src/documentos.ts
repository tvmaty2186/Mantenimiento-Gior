/** Documentos con vencimiento (ADR 022). El estado se calcula, no se guarda. */

export const CATEGORIAS_DOCUMENTO = [
  'habilitacion', 'certificado', 'seguro', 'contrato', 'manual', 'garantia', 'plano', 'otro',
  'cedula_verde', 'cedula_azul', 'vtv', 'patente', 'titulo',
] as const;
export type CategoriaDocumento = (typeof CATEGORIAS_DOCUMENTO)[number];

/** Las que se ofrecen para un vehículo (ADR 174) y las que son solo de vehículos. */
export const CATEGORIAS_VEHICULO: readonly CategoriaDocumento[] = [
  'cedula_verde', 'cedula_azul', 'seguro', 'vtv', 'patente', 'titulo', 'certificado', 'garantia', 'manual', 'otro',
];
const SOLO_VEHICULO: readonly CategoriaDocumento[] = ['cedula_verde', 'cedula_azul', 'vtv', 'patente', 'titulo'];
export const categoriasPara = (deVehiculo: boolean): readonly CategoriaDocumento[] =>
  deVehiculo ? CATEGORIAS_VEHICULO : CATEGORIAS_DOCUMENTO.filter((c) => !SOLO_VEHICULO.includes(c));

/** Lo que ve el técnico, con el más nuevo primero: el archivo actual; de una cédula, los dos últimos (frente y dorso). */
export function archivosALaVista<T>(categoria: CategoriaDocumento, archivos: T[]): T[] {
  return archivos.slice(0, categoria === 'cedula_verde' || categoria === 'cedula_azul' ? 2 : 1);
}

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
