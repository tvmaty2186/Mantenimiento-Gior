import { describe, expect, it } from 'vitest';
import { aLienzo, firmaValida, trazosAPath, type Trazos } from '../src/firmas';

const linea = (n: number, y = 50): Trazos => [Array.from({ length: n }, (_, i) => [i * 10, y] as [number, number])];

describe('firmas', () => {
  it('acepta una firma con suficientes puntos (como privado.firma_valida)', () => {
    expect(firmaValida(linea(10))).toBe(true);
    expect(firmaValida(linea(9))).toBe(false);
    expect(firmaValida([])).toBe(false);
    expect(firmaValida('firma')).toBe(false);
  });
  it('rechaza puntos fuera del lienzo', () => {
    expect(firmaValida([[...linea(10)[0]!, [601, 10]]])).toBe(false);
    expect(firmaValida([[...linea(10)[0]!, [10, -1]]])).toBe(false);
  });
  it('lleva coordenadas de pantalla al lienzo', () => {
    expect(aLienzo(150, 50, 300, 100)).toEqual([300, 100]);
    expect(aLienzo(-5, 500, 300, 100)).toEqual([0, 200]);
  });
  it('arma el path SVG', () => {
    expect(trazosAPath([[[1, 2], [3, 4]], [[5, 6]]])).toBe('M1 2L3 4M5 6l0.1 0');
  });
});
