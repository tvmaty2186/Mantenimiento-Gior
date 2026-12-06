import { describe, expect, it } from 'vitest';
import { atajosPeriodo, leerPeriodo } from './periodo';

describe('período de reportes', () => {
  const ahora = new Date('2026-03-15T15:00:00Z');
  it('avisa si una fecha está mal escrita y usa los últimos 30 días', () => {
    const p = leerPeriodo({ desde: '15/03/2026' }, 30, ahora);
    expect(p.invalida).toBe(true);
    expect(p).toMatchObject({ desde: '2026-02-14', hasta: '2026-03-15' });
    expect(leerPeriodo({ desde: '2026-03-01' }, 30, ahora).invalida).toBe(false);
  });
  it('atajos: este mes, mes pasado y últimos 30 días', () => {
    expect(atajosPeriodo(ahora)).toEqual([
      { clave: 'esteMes', desde: '2026-03-01', hasta: '2026-03-15' },
      { clave: 'mesPasado', desde: '2026-02-01', hasta: '2026-02-28' },
      { clave: 'ultimos30', desde: '2026-02-14', hasta: '2026-03-15' },
    ]);
  });
});
