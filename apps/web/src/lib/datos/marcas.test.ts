import { describe, expect, it } from 'vitest';
import { inicialesMarca, marcasDeLocales } from './marcas';

describe('marcas de locales (ADR 113)', () => {
  it('junta sin importar mayúsculas, cuenta y ordena por cantidad', () => {
    const r = marcasDeLocales(['Kentucky', 'kentucky', 'Kentucky', 'Sbarro', null, '  ', 'Dandy'], (n) => (n === 'Kentucky' ? '/k.png' : null));
    expect(r).toEqual([
      { nombre: 'Kentucky', locales: 3, logoUrl: '/k.png' },
      { nombre: 'Dandy', locales: 1, logoUrl: null },
      { nombre: 'Sbarro', locales: 1, logoUrl: null },
    ]);
  });

  it('arma las iniciales para las marcas sin logo', () => {
    expect(inicialesMarca('Chicken Chill')).toBe('CC');
    expect(inicialesMarca('Kentucky')).toBe('KE');
    expect(inicialesMarca('Dandy / Sunny')).toBe('DS');
    expect(inicialesMarca('')).toBe('?');
  });
});
