import { describe, expect, it } from 'vitest';
import { armarReporte, claveHuellaError, crearFiltroErrores, leerError } from '../src/errores';

describe('reporte de errores', () => {
  it('lee Error, texto y objetos', () => {
    expect(leerError(new TypeError('x is undefined')).mensaje).toBe('TypeError: x is undefined');
    expect(leerError('falló')).toEqual({ mensaje: 'falló', pila: null });
    expect(leerError({ code: 1 }).mensaje).toBe('{"code":1}');
  });

  it('recorta a los largos de la base', () => {
    const r = armarReporte('panel', 'a'.repeat(900), { ruta: ' /admin ', version: '', ahora: new Date('2026-12-07T10:00:00Z') });
    expect(r.mensaje).toHaveLength(500);
    expect(r.ruta).toBe('/admin');
    expect(r.version).toBeNull();
    expect(r.ocurridoEn).toBe('2026-12-07T10:00:00.000Z');
  });

  it('los iguales (cambian números o ids) tienen la misma huella', () => {
    const a = claveHuellaError('app', 'Falló la OT 123', 'Error: Falló\n    at hacer (ot.tsx:40:1)');
    const b = claveHuellaError('app', 'Falló la OT 456', 'Error: Falló\n    at hacer (ot.tsx:41:9)');
    expect(a).toBe(b);
    expect(claveHuellaError('panel', 'Falló la OT 1', null)).not.toBe(claveHuellaError('app', 'Falló la OT 1', null));
  });

  it('el filtro deja pasar cada error una vez por minuto y un máximo en total', () => {
    const pasa = crearFiltroErrores(3, 60_000);
    const r = (m: string) => armarReporte('panel', m);
    expect(pasa(r('uno'), 0)).toBe(true);
    expect(pasa(r('uno'), 1000)).toBe(false);
    expect(pasa(r('uno'), 61_000)).toBe(true);
    expect(pasa(r('dos'), 61_000)).toBe(true);
    expect(pasa(r('tres'), 61_000)).toBe(false);
  });
});
