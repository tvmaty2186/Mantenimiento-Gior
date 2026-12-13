import { describe, expect, it } from 'vitest';
import { estadoReposicion, ordenarACargo, reponerEl } from './herramientas';
import type { ACargoTecnico } from './tipos';

describe('reposición de ropa y EPP (RF-STK-09)', () => {
  it('calcula el día de reposición en hora argentina', () => {
    expect(reponerEl('2026-12-14T01:00:00Z', 30)).toBe('2027-01-12');
    expect(reponerEl('2026-12-14T01:00:00Z', null)).toBeNull();
  });

  it('marca lo vencido y lo que vence en los próximos 15 días', () => {
    expect(estadoReposicion('2026-12-13', '2026-12-13')).toBe('vencido');
    expect(estadoReposicion('2026-12-28', '2026-12-13')).toBe('pronto');
    expect(estadoReposicion('2026-12-29', '2026-12-13')).toBeNull();
    expect(estadoReposicion(null, '2026-12-13')).toBeNull();
  });

  it('solo cuenta la última entrega de cada artículo', () => {
    const r = (fecha: string, reponer: string) => ({ nombre: 'Guantes', categoria: 'epp' as const, cantidad: 1, unidad: 'caja', fecha, entregaId: fecha, reponerEl: reponer });
    const [t] = ordenarACargo([
      { tecnicoId: 't', tecnicoNombre: 'T', herramientas: [], recibido: [r('2026-10-01T12:00:00Z', '2026-10-31'), r('2026-12-01T12:00:00Z', '2026-12-31')] } satisfies ACargoTecnico,
    ]);
    expect(t!.recibido.map((x) => x.reponerEl)).toEqual(['2026-12-31', null]);
  });
});
