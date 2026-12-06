import { textos } from '@gior/ui/textos';

/** Mensaje para el técnico: sin señal → aviso de conexión; si no, el texto de la base (ya está en castellano). */
export function mensajeError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '');
  if (/network|fetch|timeout|internet/i.test(m)) return textos.mensajes.sinConexion;
  if (/invalid login credentials/i.test(m)) return textos.mensajes.credencialesInvalidas;
  return m || textos.mensajes.sinConexion;
}
