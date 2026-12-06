/** Plan en varios locales (ADR 052): a qué locales y equipos va cada plan. */
export const MAX_PLANES_JUNTOS = 500;

const normal = (t: string) => t.trim().toLocaleLowerCase('es');

/**
 * Sin tipo de equipo: un plan por local elegido (sin equipo).
 * Con tipo: un plan por cada equipo activo de ese tipo en los locales elegidos (sin mayúsculas ni espacios de más).
 */
export function destinosPlan(
  localesElegidos: string[],
  equipos: Array<{ id: string; localId: string; tipo?: string | null; activo?: boolean }>,
  tipoEquipo: string | null,
): Array<{ localId: string; equipoId: string | null }> {
  const locales = [...new Set(localesElegidos)];
  if (!tipoEquipo || !tipoEquipo.trim()) return locales.map((localId) => ({ localId, equipoId: null }));
  const tipo = normal(tipoEquipo);
  const elegidos = new Set(locales);
  return equipos
    .filter((e) => e.activo !== false && elegidos.has(e.localId) && e.tipo && normal(e.tipo) === tipo)
    .map((e) => ({ localId: e.localId, equipoId: e.id }));
}
