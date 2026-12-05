import { describe, expect, it } from 'vitest';
import { candidatosDespacho, type TecnicoDespacho } from '../src/despacho';

const ahora = new Date('2026-12-07T12:00:00-03:00');
const base = (id: string, x: Partial<TecnicoDespacho> = {}): TecnicoDespacho => ({
  id, especialidades: ['plom'], locales: [], turnos: [], ultimaPosicion: null, carga: 0, ...x,
});
const ot = (x: Partial<Parameters<typeof candidatosDespacho>[1]> = {}) => ({
  localId: 'pal', areaId: 'plom', atencion: 'programada' as const, momento: ahora, local: { lat: -34.58, lng: -58.42 }, ...x,
});

describe('candidatosDespacho', () => {
  it('prefiere al que cubre el local y nunca elige a alguien sin la especialidad', () => {
    const r = candidatosDespacho([base('toda'), base('local', { locales: ['pal'] }), base('elec', { especialidades: ['elec'] })], ot(), false, ahora);
    expect(r.map((c) => c.id)).toEqual(['local', 'toda', 'elec']);
    expect(r[2]!.apto).toBe(false);
  });

  it('fuera de su zona no es apto', () => {
    const r = candidatosDespacho([base('bel', { locales: ['bel'] })], ot(), false, ahora);
    expect(r[0]).toMatchObject({ cobertura: 'fuera', apto: false });
  });

  it('de vacaciones no es apto; guardia pasiva sobre un franco sí', () => {
    const r = candidatosDespacho(
      [
        base('vac', { turnos: [{ tipo: 'vacaciones', inicio: '2026-12-01T00:00:00-03:00', fin: '2026-12-10T00:00:00-03:00' }] }),
        base('gp', {
          turnos: [
            { tipo: 'franco', inicio: '2026-12-07T00:00:00-03:00', fin: '2026-12-08T00:00:00-03:00' },
            { tipo: 'guardia_pasiva', inicio: '2026-12-07T08:00:00-03:00', fin: '2026-12-07T20:00:00-03:00' },
          ],
        }),
      ],
      ot(), true, ahora,
    );
    expect(r.map((c) => [c.id, c.apto, c.turno])).toEqual([['gp', true, 'guardia_pasiva'], ['vac', false, 'vacaciones']]);
  });

  it('inmediata: si la empresa carga turnos, solo quien está de turno o guardia; entre ellos, el más cerca', () => {
    const turno = [{ tipo: 'trabajo' as const, inicio: '2026-12-07T08:00:00-03:00', fin: '2026-12-07T16:00:00-03:00' }];
    const r = candidatosDespacho(
      [
        base('libre', { locales: ['pal'] }),
        base('lejos', { turnos: turno, ultimaPosicion: { lat: -34.7, lng: -58.5, en: '2026-12-07T11:50:00-03:00' } }),
        base('cerca', { turnos: turno, ultimaPosicion: { lat: -34.581, lng: -58.421, en: '2026-12-07T11:50:00-03:00' } }),
      ],
      ot({ atencion: 'inmediata' }), true, ahora,
    );
    expect(r.filter((c) => c.apto).map((c) => c.id)).toEqual(['cerca', 'lejos']);
    expect(r.find((c) => c.id === 'libre')!.apto).toBe(false);
  });

  it('a igual puntaje, el que tiene menos OTs abiertas', () => {
    const r = candidatosDespacho([base('a', { carga: 2 }), base('b', { carga: 0 })], ot(), false, ahora);
    expect(r[0]!.id).toBe('b');
  });
});
