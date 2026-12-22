import { describe, expect, it } from 'vitest';
import { CONFIG_SEGUIMIENTO_INICIAL, distanciaMetros, enHorarioSeguimiento, enHorarioTecnico, leerSeguimientoPropio, puntoMasCercano, mismoLugar } from '../src/ubicacion';

describe('distanciaMetros', () => {
  it('mide distancias cortas con precisión de metros', () => {
    // Obelisco → Plaza de Mayo: unos 1.000 m.
    const d = distanciaMetros(-34.603722, -58.381592, -34.608147, -58.370226);
    expect(d).toBeGreaterThan(1100);
    expect(d).toBeLessThan(1200);
  });
  it('da cero para el mismo punto', () => {
    expect(distanciaMetros(-34.6, -58.4, -34.6, -58.4)).toBe(0);
  });
});

describe('enHorarioSeguimiento', () => {
  const config = { ...CONFIG_SEGUIMIENTO_INICIAL, activo: true };
  // 2026-12-07 es lunes. 12:00 UTC = 09:00 en Argentina.
  it('sigue en horario y día de trabajo', () => {
    expect(enHorarioSeguimiento(config, new Date('2026-12-07T12:00:00Z'))).toBe(true);
  });
  it('no sigue fuera de hora, en fin de semana ni con el seguimiento apagado', () => {
    expect(enHorarioSeguimiento(config, new Date('2026-12-07T22:00:00Z'))).toBe(false); // 19:00
    expect(enHorarioSeguimiento(config, new Date('2026-12-06T13:00:00Z'))).toBe(false); // domingo
    expect(enHorarioSeguimiento({ ...config, activo: false }, new Date('2026-12-07T12:00:00Z'))).toBe(false);
  });
  it('un turno que cruza la medianoche cuenta para el día en que empezó', () => {
    const noche = { ...config, dias: [5], horaDesde: '22:00', horaHasta: '06:00' };
    expect(enHorarioSeguimiento(noche, new Date('2026-12-12T04:00:00Z'))).toBe(true); // viernes 01:00 → sábado
    expect(enHorarioSeguimiento(noche, new Date('2026-12-11T04:00:00Z'))).toBe(false); // jueves → viernes 01:00
  });
});

describe('puntoMasCercano', () => {
  it('elige el más cercano y dice si está dentro del radio', () => {
    const puntos = [
      { id: 'a', nombre: 'Pañol', lat: -34.6, lng: -58.4, radioM: 100 },
      { id: 'b', nombre: 'Taller', lat: -34.61, lng: -58.41, radioM: 100 },
    ];
    const r = puntoMasCercano(-34.6003, -58.4, puntos);
    expect(r?.punto.id).toBe('a');
    expect(r?.dentro).toBe(true);
    expect(puntoMasCercano(-34.605, -58.405, puntos)?.dentro).toBe(false);
    expect(puntoMasCercano(0, 0, [])).toBeNull();
  });
});

describe('mismoLugar (ADR 056)', () => {
  const ahora = new Date('2026-12-06T15:00:00Z');
  const hace = (min: number) => new Date(ahora.getTime() - min * 60_000).toISOString();
  const base = { lat: -34.5889, lng: -58.4305 };
  it('no repite una posición a menos de la distancia mínima', () => {
    // ~30 m al norte
    expect(mismoLugar({ ...base, registradaEn: hace(2) }, { lat: -34.58863, lng: -58.4305 }, 50, ahora)).toBe(true);
  });
  it('guarda si se movió más que la distancia mínima', () => {
    // ~110 m al norte
    expect(mismoLugar({ ...base, registradaEn: hace(2) }, { lat: -34.5879, lng: -58.4305 }, 50, ahora)).toBe(false);
  });
  it('guarda una cada 30 minutos aunque siga en el mismo lugar', () => {
    expect(mismoLugar({ ...base, registradaEn: hace(29) }, base, 50, ahora)).toBe(true);
    expect(mismoLugar({ ...base, registradaEn: hace(30) }, base, 50, ahora)).toBe(false);
  });
  it('la primera siempre se guarda', () => {
    expect(mismoLugar(null, base, 50, ahora)).toBe(false);
  });
});

describe('enHorarioTecnico (ADR 152, igual que privado.en_horario_seguimiento con el técnico)', () => {
  const config = { ...CONFIG_SEGUIMIENTO_INICIAL, activo: true, dias: [1, 2, 3, 4, 5], horaDesde: '08:00', horaHasta: '18:00' };
  const mie12 = new Date('2026-12-23T12:00:00-03:00');
  const mie22 = new Date('2026-12-23T22:00:00-03:00');
  const noche = { fecha: '2026-12-23', inicio: '2026-12-23T23:00:00Z', fin: '2026-12-24T03:00:00Z', tipo: 'trabajo' };
  it('sin turnos usa el horario de la empresa', () => {
    const propio = leerSeguimientoPropio({ seguir_24h: false, turnos: [] });
    expect(enHorarioTecnico(config, propio, mie12)).toBe(true);
    expect(enHorarioTecnico(config, propio, mie22)).toBe(false);
    expect(enHorarioTecnico(config, null, mie12)).toBe(true);
  });
  it('con turnos, solo dentro de un turno de trabajo o guardia activa', () => {
    const propio = { seguir24h: false, turnos: [noche] };
    expect(enHorarioTecnico(config, propio, mie22)).toBe(true);
    expect(enHorarioTecnico(config, propio, mie12)).toBe(false);
    const pasiva = { seguir24h: false, turnos: [{ ...noche, tipo: 'guardia_pasiva' }] };
    expect(enHorarioTecnico(config, pasiva, mie22)).toBe(false);
  });
  it('un turno lejano (más de 7 días) no cuenta: vuelve al horario de la empresa', () => {
    const lejos = { seguir24h: false, turnos: [{ ...noche, fecha: '2027-01-05', inicio: '2027-01-05T23:00:00Z', fin: '2027-01-06T03:00:00Z' }] };
    expect(enHorarioTecnico(config, lejos, mie12)).toBe(true);
  });
  it('24 horas sigue siempre, salvo con el seguimiento apagado', () => {
    const propio = { seguir24h: true, turnos: [] };
    expect(enHorarioTecnico(config, propio, new Date('2026-12-27T03:00:00-03:00'))).toBe(true);
    expect(enHorarioTecnico({ ...config, activo: false }, propio, mie12)).toBe(false);
  });
});
