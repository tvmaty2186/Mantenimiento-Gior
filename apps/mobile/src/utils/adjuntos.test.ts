import { describe, expect, it } from 'vitest';
import { aHex, codigoDesdeQr, mimesParaSelector, tipoPermitido } from './adjuntos';

describe('adjuntos', () => {
  it('lee el código del QR del equipo', () => {
    const c = 'a'.repeat(16) + '0123456789abcdef';
    expect(codigoDesdeQr(`https://mantenimiento-gior.vercel.app/e/${c}`)).toBe(c);
    expect(codigoDesdeQr(c.toUpperCase())).toBe(c);
    expect(codigoDesdeQr('https://otra.com/x')).toBeNull();
    expect(codigoDesdeQr(`https://x/e/${c}extra`)).toBeNull();
  });

  it('respeta las extensiones de la pregunta', () => {
    expect(tipoPermitido('application/pdf', ['pdf'])).toBe(true);
    expect(tipoPermitido('image/png', ['pdf'])).toBe(false);
    expect(tipoPermitido('image/webp', ['jpg'])).toBe(true);
    expect(mimesParaSelector(['pdf', 'xlsx', 'dwg'])).toEqual([
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]);
  });

  it('pasa el resumen a hexadecimal', () => {
    expect(aHex(new Uint8Array([0, 15, 255]).buffer)).toBe('000fff');
  });
});
