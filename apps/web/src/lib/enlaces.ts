/**
 * Enlaces para compartir (ADR 123).
 * La APK se publica como "versión" de GitHub con el nombre gior-tecnicos.apk: esa dirección no cambia ni vence.
 * Mientras no haya ninguna, /app lleva al archivo de la última compilación de Expo (vence a los 14 días:
 * al armar una APK nueva, actualizar APK_EXPO).
 */
export const APK_GITHUB = 'https://github.com/tvmaty2186/Mantenimiento-Gior/releases/latest/download/gior-tecnicos.apk';
export const APK_EXPO = 'https://expo.dev/artifacts/eas/oVTCL0SGKJr7909O2O2egTTvPkxpNd8fEtD603dEMY4.apk';

export type TipoEnlace = 'app' | 'portal' | 'panel';

/** Ruta de cada enlace dentro del panel (se completa con la dirección del panel). */
export const RUTA_ENLACE: Record<TipoEnlace, string> = { app: '/app', portal: '/local', panel: '/ingresar' };

/** Mensaje listo para mandar con el enlace. */
export function mensajeEnlace(tipo: TipoEnlace, url: string): string {
  if (tipo === 'app') {
    return `Hola, bajá la app de Mantenimiento desde este enlace: ${url} . Al instalarla, el celular te pide permitir ` +
      'apps de fuentes desconocidas: aceptá. Después entrás con tu usuario y contraseña.';
  }
  if (tipo === 'portal') {
    return `Hola, desde este enlace pedís los arreglos de tu local y ves cómo van: ${url} . Entrás con tu usuario y contraseña.`;
  }
  return `Hola, este es el panel de Mantenimiento: ${url} . Entrás con tu usuario y contraseña.`;
}
