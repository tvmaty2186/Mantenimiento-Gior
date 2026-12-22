import { describe, expect, it } from 'vitest';
import { CONFIG_SEGUIMIENTO_INICIAL } from '@gior/shared';
import { debeEnviar, intervaloMs } from './seguimiento';

// Lunes 7 de diciembre de 2026, 11:00 de Argentina (14:00 UTC).
const lunes11 = new Date('2026-12-07T14:00:00Z');
const config = { ...CONFIG_SEGUIMIENTO_INICIAL, activo: true };
const palermo = { lat: -34.5889, lng: -58.4305 };

describe('seguimiento de la app (ADR 060)', () => {
  it('no manda fuera de horario ni con el seguimiento apagado', () => {
    expect(debeEnviar(config, null, palermo, new Date('2026-12-07T23:30:00Z'))).toBe(false);
    expect(debeEnviar({ ...config, activo: false }, null, palermo, lunes11)).toBe(false);
    expect(debeEnviar(null, null, palermo, lunes11)).toBe(false);
  });
  it('manda la primera y no repite el mismo lugar, salvo cada 30 minutos', () => {
    expect(debeEnviar(config, null, palermo, lunes11)).toBe(true);
    const hace5 = { ...palermo, registradaEn: new Date(lunes11.getTime() - 5 * 60_000).toISOString() };
    expect(debeEnviar(config, hace5, { lat: -34.58872, lng: -58.4305 }, lunes11)).toBe(false);
    expect(debeEnviar(config, hace5, { lat: -34.5844, lng: -58.4305 }, lunes11)).toBe(true);
    const hace31 = { ...palermo, registradaEn: new Date(lunes11.getTime() - 31 * 60_000).toISOString() };
    expect(debeEnviar(config, hace31, palermo, lunes11)).toBe(true);
  });
  it('con turnos o con las 24 horas manda según el técnico (ADR 152)', () => {
    const domingo3 = new Date('2026-12-06T06:00:00Z');
    expect(debeEnviar(config, null, palermo, domingo3)).toBe(false);
    expect(debeEnviar(config, null, palermo, domingo3, { seguir24h: true, turnos: [] })).toBe(true);
    const franco = { seguir24h: false, turnos: [{ fecha: '2026-12-07', inicio: '2026-12-07T03:00:00Z', fin: '2026-12-08T03:00:00Z', tipo: 'franco' }] };
    expect(debeEnviar(config, null, palermo, lunes11, franco)).toBe(false);
  });
  it('el intervalo queda entre 30 segundos y 2 minutos', () => {
    expect(intervaloMs({ ...config, intervaloSeg: 10 })).toBe(30_000);
    expect(intervaloMs({ ...config, intervaloSeg: 120 })).toBe(120_000);
    expect(intervaloMs({ ...config, intervaloSeg: 600 })).toBe(120_000);
  });
});
