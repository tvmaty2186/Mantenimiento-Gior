import { describe, expect, it } from 'vitest';
import { desplazamientoParaCampo, espacioPorTeclado } from './teclado';

describe('teclado (ADR 188)', () => {
  it('no mueve nada si el campo ya se ve sobre el teclado', () => {
    expect(desplazamientoParaCampo(100, 48, 500)).toBe(0);
  });
  it('baja lo justo para que el campo quede arriba del teclado, con margen', () => {
    expect(desplazamientoParaCampo(600, 48, 500)).toBe(172);
  });
  it('Android: el alto ya viene sin la barra de navegación, no se descuenta de nuevo', () => {
    expect(espacioPorTeclado(320, 48, false)).toBe(320);
    expect(espacioPorTeclado(0, 48, false)).toBe(0);
  });
  it('iPhone: el alto incluye el área segura y se descuenta', () => {
    expect(espacioPorTeclado(320, 34, true)).toBe(286);
    expect(espacioPorTeclado(0, 34, true)).toBe(0);
  });
});
