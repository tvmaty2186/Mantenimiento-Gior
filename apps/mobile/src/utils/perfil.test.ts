import { describe, expect, it } from 'vitest';
import { aBase64, iniciales, urlCredencial } from './perfil';

const ID = '0c7a5e58-0b4c-4cb3-94e4-a89423ff8ea8';

describe('urlCredencial', () => {
  it('arma la dirección de verificación', () => {
    expect(urlCredencial(ID, 'https://panel.test/')).toBe(`https://panel.test/c/${ID}`);
  });
  it('rechaza un código que no es válido', () => {
    expect(urlCredencial('x')).toBeNull();
  });
});

describe('iniciales', () => {
  it('toma la primera letra de nombre y apellido', () => {
    expect(iniciales('juan', 'Pérez')).toBe('JP');
    expect(iniciales('', '')).toBe('?');
  });
});

describe('aBase64', () => {
  it('codifica igual que Buffer', () => {
    for (const t of ['', 'a', 'ab', 'abc', 'Gior técnicos ✓']) {
      const b = new TextEncoder().encode(t);
      expect(aBase64(b)).toBe(Buffer.from(b).toString('base64'));
    }
  });
});
