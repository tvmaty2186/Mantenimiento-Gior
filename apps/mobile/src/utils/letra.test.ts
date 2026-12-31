import { describe, expect, it } from 'vitest';
import { familiaPara } from './letra';

describe('letra de la app (ADR 194)', () => {
  it('cada grosor tiene su familia', () => {
    expect(familiaPara(undefined, false)).toBe('Atkinson-400');
    expect(familiaPara('700', false)).toBe('Atkinson-700');
    expect(familiaPara('bold', true)).toBe('Atkinson-700');
    expect(familiaPara('normal', false)).toBe('Atkinson-400');
  });
  it('un texto dentro de otro hereda el grosor de afuera', () => {
    expect(familiaPara(undefined, true)).toBeNull();
  });
});
