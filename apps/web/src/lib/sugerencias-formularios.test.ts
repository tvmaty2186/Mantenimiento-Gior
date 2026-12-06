import { describe, expect, it } from 'vitest';
import { separarSugeridos } from './sugerencias-formularios';

const F = [
  { id: 'aire', uso: 'equipo' as const, tiposEquipo: ['Aire acondicionado'] },
  { id: 'freidora', uso: 'equipo' as const, tiposEquipo: ['Freidora'] },
  { id: 'apertura', uso: 'local' as const, tiposEquipo: [] },
  { id: 'visita', uso: 'general' as const, tiposEquipo: [] },
];
const ids = (r: { sugeridos: Array<{ id: string }>; otros: Array<{ id: string }> }) => [r.sugeridos.map((f) => f.id), r.otros.map((f) => f.id)];

describe('separarSugeridos', () => {
  it('con una freidora elegida sugiere el de freidoras', () => {
    expect(ids(separarSugeridos(F, ['  freidora ']))).toEqual([['freidora'], ['aire', 'apertura', 'visita']]);
  });
  it('sin equipos sugiere los del local', () => {
    expect(ids(separarSugeridos(F, []))).toEqual([['apertura'], ['aire', 'freidora', 'visita']]);
  });
  it('con equipos sin tipo no sugiere nada', () => {
    expect(ids(separarSugeridos(F, [null]))[0]).toEqual([]);
  });
});
