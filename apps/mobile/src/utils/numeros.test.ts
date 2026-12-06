import { describe, expect, it } from 'vitest';
import { leerNumero } from './numeros';

describe('leerNumero', () => {
  it('acepta coma decimal y vacío', () => {
    expect(leerNumero('3,5')).toBe(3.5);
    expect(leerNumero(' -2 ')).toBe(-2);
    expect(leerNumero('')).toBeUndefined();
    expect(leerNumero('abc')).toBe('no es un número');
  });
});
