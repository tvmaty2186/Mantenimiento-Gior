import { describe, expect, it } from 'vitest';
import { diaCompleto, diaDeOrden, ordenesPorDia, rangoMes, type OrdenAlmanaque } from './almanaque';

const ot = (id: string, p: Partial<OrdenAlmanaque>): OrdenAlmanaque => ({
  id,
  numero: Number(id),
  titulo: `OT ${id}`,
  descripcion: null,
  estado: 'asignada',
  prioridad: 'media',
  tipo: 'correctiva',
  local: 'Palermo',
  programadaPara: null,
  venceEn: null,
  version: 1,
  finalizadaEn: null,
  ...p,
});

describe('almanaque', () => {
  it('ubica cada OT en su día argentino: programada o, sin fecha, el día que terminó', () => {
    expect(diaDeOrden(ot('1', { programadaPara: '2026-12-22T01:30:00Z' }))).toBe('2026-12-21');
    expect(diaDeOrden(ot('2', { estado: 'finalizada', finalizadaEn: '2026-12-10T15:00:00Z' }))).toBe('2026-12-10');
    expect(diaDeOrden(ot('3', {}))).toBeNull();
  });

  it('agrupa por día, deja aparte las abiertas sin fecha y saca las canceladas', () => {
    const { porDia, sinFecha } = ordenesPorDia([
      ot('1', { programadaPara: '2026-12-21T12:00:00Z' }),
      ot('2', { programadaPara: '2026-12-21T15:00:00Z', estado: 'finalizada' }),
      ot('3', {}),
      ot('4', { programadaPara: '2026-12-21T13:00:00Z', estado: 'cancelada' }),
    ]);
    expect(porDia.get('2026-12-21')?.map((o) => o.id).sort()).toEqual(['1', '2']);
    expect(sinFecha.map((o) => o.id)).toEqual(['3']);
  });

  it('un día está completo si todas sus OT están hechas', () => {
    expect(diaCompleto([ot('1', { estado: 'finalizada' }), ot('2', { estado: 'validada' })])).toBe(true);
    expect(diaCompleto([ot('1', { estado: 'finalizada' }), ot('2', {})])).toBe(false);
    expect(diaCompleto([])).toBe(false);
  });

  it('el rango del mes va en hora argentina y cruza el año', () => {
    expect(rangoMes('2026-12')).toEqual({ desde: '2026-12-01T00:00:00-03:00', hasta: '2027-01-01T00:00:00-03:00' });
  });
});
