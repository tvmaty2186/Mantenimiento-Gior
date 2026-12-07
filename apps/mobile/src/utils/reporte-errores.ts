import type { ReporteError } from '@gior/shared';

/** Como mucho tantos errores esperando señal en el celular (ADR 064). */
export const MAXIMO_EN_ESPERA = 20;

/** Agrega un reporte a los que esperan señal: si se pasa del máximo, quedan los más nuevos. */
export function encolarError(lista: ReporteError[], r: ReporteError, maximo = MAXIMO_EN_ESPERA): ReporteError[] {
  return [...lista, r].slice(-maximo);
}

/** Texto de la versión de la app: la del APK y, si vino por actualización automática, el id corto de esa actualización. */
export function textoVersionApp(versionApk: string | null | undefined, idActualizacion: string | null | undefined): string {
  const v = versionApk || '?';
  return idActualizacion ? `${v} (${idActualizacion.slice(0, 8)})` : v;
}
