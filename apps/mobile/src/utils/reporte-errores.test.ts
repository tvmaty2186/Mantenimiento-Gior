import { describe, expect, it } from 'vitest';
import { armarReporte } from '@gior/shared';
import { encolarError, textoVersionApp } from './reporte-errores';

describe('reporte de errores de la app (ADR 064)', () => {
  it('guarda como mucho el máximo y deja los más nuevos', () => {
    let lista = [] as ReturnType<typeof armarReporte>[];
    for (let i = 0; i < 5; i++) lista = encolarError(lista, armarReporte('app', new Error(`e${i}`)), 3);
    expect(lista.map((r) => r.mensaje)).toEqual(['e2', 'e3', 'e4']);
  });

  it('arma la versión con el id de la actualización', () => {
    expect(textoVersionApp('1.0.0', null)).toBe('1.0.0');
    expect(textoVersionApp('1.0.0', 'abcdef12-3456')).toBe('1.0.0 (abcdef12)');
    expect(textoVersionApp(undefined, undefined)).toBe('?');
  });
});
