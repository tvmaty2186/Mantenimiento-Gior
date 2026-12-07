/**
 * Qué pasó al buscar una actualización (ADR 064):
 * - sin_conexion: no hay internet; no es un error del sistema.
 * - sin_versiones: el canal todavía no tiene versiones publicadas (HTTP 400 "no branches linked"); la app está al día.
 * - otro: un error de verdad, se reporta.
 */
export function clasificarErrorActualizacion(e: unknown): 'sin_conexion' | 'sin_versiones' | 'otro' {
  const t = String(e instanceof Error ? e.message : e);
  if (/no branches linked|no update available|no updates? (are )?available/i.test(t)) return 'sin_versiones';
  if (/network|fetch|timeout|timed out|internet|unable to resolve host|offline/i.test(t)) return 'sin_conexion';
  return 'otro';
}
