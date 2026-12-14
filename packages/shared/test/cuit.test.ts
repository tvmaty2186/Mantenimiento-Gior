import { describe, expect, it } from 'vitest';
import { cuitValido, formatoCuit, limpiarCuit } from '../src/cuit';

describe('CUIT', () => {
  it('limpia guiones, espacios y el número de Excel', () => {
    expect(limpiarCuit('30-71430317-8')).toBe('30714303178');
    expect(limpiarCuit(30714303178.0)).toBe('30714303178');
  });
  it('valida el dígito verificador', () => {
    expect(cuitValido('30-71430317-8')).toBe(true);
    expect(cuitValido('33711858429')).toBe(true);
    expect(cuitValido('30714303179')).toBe(false);
    expect(cuitValido('3071430317')).toBe(false);
  });
  it('se muestra con guiones', () => {
    expect(formatoCuit('30714303178')).toBe('30-71430317-8');
    expect(formatoCuit(null)).toBe('');
  });
});
