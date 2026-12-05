import { describe, expect, it } from 'vitest';
import { normalizarCodigoQr } from '../src/etiquetas';

describe('normalizarCodigoQr', () => {
  it('acepta numeraciones y códigos alfanuméricos de rollos comprados', () => {
    expect(normalizarCodigoQr('000123')).toBe('000123');
    expect(normalizarCodigoQr('  GIOR-A-0042 ')).toBe('GIOR-A-0042');
    expect(normalizarCodigoQr('lote_7.15')).toBe('lote_7.15');
  });
  it('toma el código de un enlace de etiqueta del sistema', () => {
    expect(normalizarCodigoQr('https://panel.gior.app/e/abc123def')).toBe('abc123def');
    expect(normalizarCodigoQr('http://127.0.0.1:3000/e/0001/')).toBe('0001');
  });
  it('rechaza textos que no sirven como etiqueta', () => {
    expect(normalizarCodigoQr('')).toBeNull();
    expect(normalizarCodigoQr('ab')).toBeNull();
    expect(normalizarCodigoQr('hola mundo')).toBeNull();
    expect(normalizarCodigoQr('x'.repeat(65))).toBeNull();
    expect(normalizarCodigoQr("1'; drop table")).toBeNull();
  });
});
