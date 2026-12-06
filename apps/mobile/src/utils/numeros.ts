/**
 * Texto que el técnico escribe en un campo numérico (acepta coma decimal). Devuelve el número; si no se puede leer,
 * un texto para que la validación compartida diga "Ingresá un número"; vacío = sin valor.
 */
export function leerNumero(t: string): number | string | undefined {
  const limpio = t.trim().replace(',', '.');
  if (!limpio) return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : 'no es un número';
}
