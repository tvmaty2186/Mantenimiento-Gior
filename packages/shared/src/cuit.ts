/** CUIT de las razones sociales (ADR 085). Se guarda solo con números (11) y se muestra 30-71430317-8. */

/** Deja solo los números; acepta "30-71430317-8", "30 71430317 8" o el número que trae Excel (30714303178). */
export function limpiarCuit(valor: unknown): string {
  if (typeof valor === 'number') return Number.isFinite(valor) ? Math.round(valor).toString() : '';
  return typeof valor === 'string' ? valor.replace(/\D/g, '') : '';
}

/** true si tiene 11 números y el dígito verificador da bien (las mismas reglas que privado.cuit_valido). */
export function cuitValido(valor: unknown): boolean {
  const c = limpiarCuit(valor);
  if (!/^\d{11}$/.test(c)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(c[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(c[10]);
}

/** 30714303178 → 30-71430317-8 (si no son 11 números, lo deja como vino). */
export function formatoCuit(valor: string | null | undefined): string {
  const c = limpiarCuit(valor ?? '');
  return c.length === 11 ? `${c.slice(0, 2)}-${c.slice(2, 10)}-${c.slice(10)}` : (valor ?? '');
}
