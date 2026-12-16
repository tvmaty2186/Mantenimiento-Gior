import { describe, expect, it } from 'vitest';
import { UNIDADES_ARTICULO, opcionesUnidad } from '../src/unidades';

describe('unidades de artículos', () => {
  it('trae las comunes, con códigos de hasta 12 caracteres y sin repetir', () => {
    const valores = UNIDADES_ARTICULO.map((u) => u.valor);
    expect(valores).toContain('u');
    expect(valores).toContain('m');
    expect(new Set(valores).size).toBe(valores.length);
    expect(valores.every((v) => v.length <= 12)).toBe(true);
  });

  it('suma la unidad que ya tenía el artículo si no está en la lista', () => {
    expect(opcionesUnidad('bidón').at(-1)).toEqual({ valor: 'bidón', nombre: 'bidón' });
    expect(opcionesUnidad('caja')).toHaveLength(UNIDADES_ARTICULO.length);
    expect(opcionesUnidad(null)).toHaveLength(UNIDADES_ARTICULO.length);
  });
});
