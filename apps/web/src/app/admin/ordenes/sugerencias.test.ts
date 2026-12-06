import { describe, expect, it } from 'vitest';
import { sugerirTecnicos } from './sugerencias';

const t = (id: string, nombre: string, especialidades: string[], locales: string[]) => ({
  id, nombre, email: `${id}@x`, especialidades, locales,
});
const tecnicos = [
  t('ana', 'Ana', ['gas'], ['bel']),
  t('beto', 'Beto', ['gas'], ['bel']),
  t('caro', 'Caro', ['frio'], ['bel']),
  t('dani', 'Dani', ['gas'], ['pal']),
];
const areas = [{ id: 'gas', nombre: 'Gas' }];
const orden = { id: 'ot-1', areaId: 'gas', localId: 'bel', programadaPara: '2026-12-07T12:00:00-03:00' };
const turno = (usuarioId: string, tipo: 'trabajo' | 'vacaciones') => ({
  usuarioId, tipo, inicio: '2026-12-07T08:00:00-03:00', fin: '2026-12-07T17:00:00-03:00',
});

describe('sugerirTecnicos (ADR 058)', () => {
  it('sin turnos cargados: sugiere por especialidad y local, y nadie sale de la lista', () => {
    const r = sugerirTecnicos(tecnicos, { orden, areas, turnos: [], ordenes: [] });
    expect(r.map((x) => [x.id, x.sugerida, x.motivos])).toEqual([
      ['ana', true, []],
      ['beto', true, []],
      ['caro', false, ['Sin especialidad Gas']],
      ['dani', false, ['No atiende este local']],
    ]);
  });

  it('con turnos: el que no está de turno o está de vacaciones pasa a Otros con el motivo', () => {
    const r = sugerirTecnicos(tecnicos, {
      orden, areas, ordenes: [],
      turnos: [turno('ana', 'trabajo'), turno('beto', 'vacaciones'), turno('caro', 'trabajo')],
    });
    expect(r.find((x) => x.id === 'ana')).toMatchObject({ sugerida: true, motivos: [] });
    expect(r.find((x) => x.id === 'beto')).toMatchObject({ sugerida: false, motivos: ['De vacaciones'] });
    expect(r.find((x) => x.id === 'dani')!.motivos).toEqual(['No atiende este local', 'No está de turno']);
  });

  it('las OT abiertas se avisan y ordenan, pero no sacan a nadie de Sugeridos', () => {
    const r = sugerirTecnicos(tecnicos, {
      orden, areas, turnos: null,
      ordenes: [
        { id: 'ot-2', estado: 'en_curso', tecnicoIds: ['ana'] },
        { id: 'ot-3', estado: 'asignada', tecnicoIds: ['ana'] },
        { id: 'ot-4', estado: 'validada', tecnicoIds: ['beto'] },
        { id: 'ot-1', estado: 'asignada', tecnicoIds: ['beto'] },
      ],
    });
    expect(r.slice(0, 2).map((x) => [x.id, x.sugerida, x.motivos])).toEqual([
      ['beto', true, []],
      ['ana', true, ['2 OT abiertas']],
    ]);
  });
});
