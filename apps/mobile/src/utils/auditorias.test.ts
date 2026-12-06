import { describe, expect, it } from 'vitest';
import { ordenarAuditorias, validarItem, vencida, type AuditoriaApp } from './auditorias';

const a = (id: string, estado: AuditoriaApp['estado'], venceEn: string): AuditoriaApp => ({
  id,
  tipo: 'control',
  mensaje: null,
  venceEn,
  estado,
  total: 1,
  completas: 0,
});

describe('auditorías en la app', () => {
  it('primero las pendientes (la que vence antes), después las demás de la más nueva', () => {
    const l = ordenarAuditorias([
      a('r1', 'revisada', '2026-11-01'),
      a('p2', 'pendiente', '2026-12-09'),
      a('e1', 'enviada', '2026-12-01'),
      a('p1', 'pendiente', '2026-12-07'),
    ]);
    expect(l.map((x) => x.id)).toEqual(['p1', 'p2', 'e1', 'r1']);
  });

  it('vencida solo si está pendiente y pasó la fecha', () => {
    const ahora = new Date('2026-12-08T00:00:00Z');
    expect(vencida(a('x', 'pendiente', '2026-12-07T00:00:00Z'), ahora)).toBe(true);
    expect(vencida(a('x', 'enviada', '2026-12-07T00:00:00Z'), ahora)).toBe(false);
  });

  it('pide estado, situación, técnico si la prestó y foto salvo si se perdió', () => {
    expect(Object.keys(validarItem({ estado: null, situacion: null, prestadaA: null, tieneFoto: false })).sort()).toEqual([
      'estado',
      'foto',
      'situacion',
    ]);
    expect(validarItem({ estado: 'bien', situacion: 'prestada', prestadaA: null, tieneFoto: true })).toEqual({
      prestadaA: 'Elegí a qué técnico se la prestaste.',
    });
    expect(validarItem({ estado: 'danada', situacion: 'perdida', prestadaA: null, tieneFoto: false })).toEqual({});
  });
});
