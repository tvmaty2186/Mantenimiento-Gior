import { describe, expect, it } from 'vitest';
import { desplazamientoParaCampo, espacioPorTeclado } from './teclado';

describe('teclado (ADR 188)', () => {
  it('no mueve nada si el campo ya se ve sobre el teclado', () => {
    expect(desplazamientoParaCampo(100, 48, 500)).toBe(0);
  });
  it('baja lo justo para que el campo quede arriba del teclado, con margen', () => {
    expect(desplazamientoParaCampo(600, 48, 500)).toBe(172);
  });
  it('descuenta la barra de navegación del alto del teclado', () => {
    expect(espacioPorTeclado(320, 48)).toBe(272);
    expect(espacioPorTeclado(0, 48)).toBe(0);
  });
});
