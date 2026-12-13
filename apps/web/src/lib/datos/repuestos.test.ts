import { describe, expect, it } from 'vitest';
import { sumarRepuestos } from './repuestos';

const e = (localNombre: string, articuloNombre: string, cantidad: number, otId: string) => ({
  localId: localNombre, localNombre, articuloId: articuloNombre, articuloNombre, unidad: 'u', cantidad, otId,
});

describe('sumarRepuestos (ADR 076)', () => {
  it('suma por local y artículo y cuenta las OT distintas', () => {
    const r = sumarRepuestos([e('Palermo', 'Filtro', 2, 'ot-1'), e('Palermo', 'Filtro', 3, 'ot-1'), e('Palermo', 'Filtro', 1, 'ot-2'), e('Belgrano', 'Burlete', 4, 'ot-3')]);
    expect(r.map((x) => [x.localNombre, x.articuloNombre, x.cantidad, x.ordenes])).toEqual([
      ['Belgrano', 'Burlete', 4, 1],
      ['Palermo', 'Filtro', 6, 2],
    ]);
  });
  it('dentro del local, primero lo más usado', () => {
    const r = sumarRepuestos([e('Palermo', 'Filtro', 1, 'ot-1'), e('Palermo', 'Burlete', 5, 'ot-1')]);
    expect(r.map((x) => x.articuloNombre)).toEqual(['Burlete', 'Filtro']);
  });
});
