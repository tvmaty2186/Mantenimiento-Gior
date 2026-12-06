import { describe, expect, it } from 'vitest';
import { destinosPlan } from './planes-varios';

const equipos = [
  { id: 'a1', localId: 'pal', tipo: 'Aire acondicionado' },
  { id: 'a2', localId: 'pal', tipo: 'aire acondicionado ' },
  { id: 'a3', localId: 'bel', tipo: 'Aire acondicionado' },
  { id: 'a4', localId: 'cab', tipo: 'Aire acondicionado', activo: false },
  { id: 'f1', localId: 'bel', tipo: 'Freidora' },
];

describe('destinosPlan', () => {
  it('sin tipo: un plan por local', () => {
    expect(destinosPlan(['pal', 'bel', 'pal'], equipos, null)).toEqual([
      { localId: 'pal', equipoId: null },
      { localId: 'bel', equipoId: null },
    ]);
  });
  it('con tipo: un plan por cada equipo de ese tipo en los locales elegidos', () => {
    expect(destinosPlan(['pal', 'bel', 'cab'], equipos, 'Aire acondicionado').map((d) => d.equipoId)).toEqual(['a1', 'a2', 'a3']);
  });
  it('si ningún equipo coincide no hay planes', () => {
    expect(destinosPlan(['pal'], equipos, 'Freidora')).toEqual([]);
  });
});
