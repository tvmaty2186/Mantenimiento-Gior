import { describe, expect, it } from 'vitest';
import { PRIVACIDAD } from './privacidad';

describe('política de privacidad (ADR 201)', () => {
  const texto = PRIVACIDAD.flatMap((s) => s.parrafos).join(' ');
  it('dice lo que pide Google Play', () => {
    expect(texto).toContain('incluso cuando la app está cerrada o no se está usando');
    expect(texto).toContain('15 días');
    expect(PRIVACIDAD.some((s) => s.titulo.includes('borre tu cuenta'))).toBe(true);
  });
  it('no publica mails ni teléfonos', () => expect(texto).not.toMatch(/@|\d{6,}/));
});
