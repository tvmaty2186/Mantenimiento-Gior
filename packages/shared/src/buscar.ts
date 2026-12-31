/**
 * Cómo se compara en todos los buscadores (ADR 200): sin tildes ni mayúsculas, y con las palabras en cualquier orden.
 * "termica tetrapolar" encuentra "Térmica 4x25 A tetrapolar". Ningún buscador compara con `toLowerCase` a mano.
 */

/** "Térmica" → "termica" (la ñ también se encuentra escrita con n). */
export function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** ¿El texto tiene todas las palabras buscadas? Sin nada escrito, sí. */
export function coincideTexto(texto: string | null | undefined | Array<string | null | undefined>, buscado: string): boolean {
  const palabras = sinTildes(buscado).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const todo = sinTildes(Array.isArray(texto) ? texto.filter(Boolean).join(' ') : (texto ?? ''));
  return palabras.every((p) => todo.includes(p));
}
