import { describe, expect, it } from 'vitest';
import { enArgentina, esCaba, limpiarDireccion } from './ubicar';

describe('ubicar (ADR 087)', () => {
  it('toma la primera dirección', () => {
    expect(limpiarDireccion('Bulnes 2772 - Av. Del Libertador 2410')).toBe('Bulnes 2772');
    expect(limpiarDireccion('Av. Boedo 942 / 944')).toBe('Av. Boedo 942');
    expect(limpiarDireccion('Parana 3745, Martinez')).toBe('Parana 3745');
    expect(limpiarDireccion('Av. Cramer 2893 (esq. Congreso)')).toBe('Av. Cramer 2893');
  });
  it('reconoce la Ciudad', () => {
    for (const t of ['CABA', 'caba', 'Capital Federal', 'Ciudad Autónoma de Buenos Aires', '', null]) expect(esCaba(t)).toBe(true);
    for (const t of ['Morón', 'Tres de Febrero', 'La Matanza']) expect(esCaba(t)).toBe(false);
  });
  it('descarta puntos fuera del país', () => {
    expect(enArgentina(-34.6, -58.4)).toBe(true);
    expect(enArgentina(40.4, -3.7)).toBe(false);
  });
});
