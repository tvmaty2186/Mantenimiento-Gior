import { textos } from '@gior/ui/textos';

const SIN_CONEXION = /network|fetch|timeout|internet|abort/i;

/** El error es por falta de señal (no por una regla de la base): lo hecho se guarda y se manda después. */
export function esSinConexion(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e ?? '');
  return SIN_CONEXION.test(m);
}

/** Mensaje para el técnico: sin señal → aviso de conexión; si no, el texto de la base (ya está en castellano). */
export function mensajeError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '');
  if (SIN_CONEXION.test(m)) return textos.mensajes.sinConexion;
  if (/invalid login credentials/i.test(m)) return textos.mensajes.credencialesInvalidas;
  return m || textos.mensajes.sinConexion;
}
