/**
 * Firmas dibujadas (ADR 023). Se guardan como trazos, sin imagen: lista de trazos, cada uno una lista de
 * puntos [x, y] enteros en un lienzo fijo de 600 × 200. Mismas reglas que privado.firma_valida().
 */

export const LIENZO_FIRMA = { ancho: 600, alto: 200 } as const;

export type Punto = [number, number];
export type Trazos = Punto[][];

export function cantidadPuntos(trazos: Trazos): number {
  return trazos.reduce((n, t) => n + t.length, 0);
}

/** true si es una firma aceptable: 1 a 60 trazos, puntos dentro del lienzo, entre 10 y 6000 puntos. */
export function firmaValida(trazos: unknown): trazos is Trazos {
  if (!Array.isArray(trazos) || trazos.length < 1 || trazos.length > 60) return false;
  for (const t of trazos) {
    if (!Array.isArray(t) || t.length < 1 || t.length > 2000) return false;
    for (const p of t) {
      if (!Array.isArray(p) || p.length !== 2) return false;
      const [x, y] = p as unknown[];
      if (typeof x !== 'number' || typeof y !== 'number') return false;
      if (!(x >= 0 && x <= LIENZO_FIRMA.ancho && y >= 0 && y <= LIENZO_FIRMA.alto)) return false;
    }
  }
  const n = cantidadPuntos(trazos as Trazos);
  return n >= 10 && n <= 6000;
}

/** Lleva un punto del tamaño en pantalla al lienzo, redondeado y dentro de los bordes. */
export function aLienzo(x: number, y: number, ancho: number, alto: number): Punto {
  const lim = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));
  return [lim((x / ancho) * LIENZO_FIRMA.ancho, LIENZO_FIRMA.ancho), lim((y / alto) * LIENZO_FIRMA.alto, LIENZO_FIRMA.alto)];
}

/** Atributo `d` de un <path> SVG con todos los trazos (un trazo de un punto se dibuja como un punto). */
export function trazosAPath(trazos: Trazos): string {
  return trazos
    .filter((t) => t.length > 0)
    .map((t) => {
      const [x0, y0] = t[0]!;
      if (t.length === 1) return `M${x0} ${y0}l0.1 0`;
      return `M${x0} ${y0}` + t.slice(1).map(([x, y]) => `L${x} ${y}`).join('');
    })
    .join('');
}
