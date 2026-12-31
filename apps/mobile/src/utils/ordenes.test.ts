import { describe, expect, it } from 'vitest';
import { accionesDisponibles, aOrden, atrasoOrden, codigoOrden, ordenarOrdenes, textoAccion, textoAtraso, type OrdenApp } from './ordenes';

const ot = (p: Partial<OrdenApp>): OrdenApp => ({
  id: String(p.numero ?? 1), numero: 1, titulo: 't', descripcion: null, estado: 'asignada', prioridad: 'media',
  tipo: 'correctiva', local: 'L', programadaPara: null, venceEn: null, version: 1, ...p,
});

describe('ordenes de la app', () => {
  it('arma el código igual que el panel', () => {
    expect(codigoOrden(42)).toBe('OT-000042');
  });

  it('pone primero lo en curso, después la prioridad y la fecha', () => {
    const lista = ordenarOrdenes([
      ot({ numero: 1, prioridad: 'baja' }),
      ot({ numero: 2, prioridad: 'urgente' }),
      ot({ numero: 3, estado: 'en_curso', prioridad: 'baja' }),
      ot({ numero: 4, prioridad: 'urgente', programadaPara: '2026-01-01T10:00:00Z' }),
    ]);
    expect(lista.map((o) => o.numero)).toEqual([3, 4, 2, 1]);
  });

  it('las de hoy van por hora, aunque la de más tarde tenga más prioridad', () => {
    const ahora = Date.parse('2026-12-31T00:30:00-03:00');
    const lista = ordenarOrdenes(
      [
        ot({ numero: 14, prioridad: 'alta', programadaPara: '2026-12-31T14:00:00-03:00' }),
        ot({ numero: 13, prioridad: 'media', programadaPara: '2026-12-31T10:00:00-03:00' }),
      ],
      ahora,
    );
    expect(lista.map((o) => o.numero)).toEqual([13, 14]);
  });

  it('lo urgente o vencido le gana a una pausada sin fecha (ADR 180)', () => {
    const ahora = Date.parse('2026-12-29T22:30:00-03:00');
    const lista = ordenarOrdenes(
      [
        ot({ numero: 6, estado: 'pausada', prioridad: 'alta' }),
        ot({ numero: 2, prioridad: 'media', programadaPara: '2026-12-29T15:00:00-03:00' }),
        ot({ numero: 1, prioridad: 'urgente', programadaPara: '2026-12-29T09:30:00-03:00', venceEn: '2026-12-29T14:00:00-03:00' }),
        ot({ numero: 4, prioridad: 'baja', programadaPara: '2026-12-30T10:00:00-03:00' }),
      ],
      ahora,
    );
    expect(lista.map((o) => o.numero)).toEqual([1, 2, 6, 4]);
  });

  it('marca vencidas y atrasadas, y una sin hora recién al día siguiente', () => {
    const ahora = Date.parse('2026-12-29T22:30:00-03:00');
    const v = atrasoOrden({ estado: 'asignada', programadaPara: '2026-12-29T09:30:00-03:00', venceEn: '2026-12-29T14:00:00-03:00' }, ahora);
    expect(v).toEqual({ tipo: 'vencida', horas: 8 });
    expect(textoAtraso(v!)).toBe('Vencida');
    const a = atrasoOrden({ estado: 'asignada', programadaPara: '2026-12-29T09:30:00-03:00', venceEn: null }, ahora);
    expect(textoAtraso(a!)).toBe('Atrasada 13 h');
    expect(atrasoOrden({ estado: 'asignada', programadaPara: '2026-12-29T00:00:00-03:00', venceEn: null }, ahora)).toBeNull();
    expect(atrasoOrden({ estado: 'en_curso', programadaPara: '2026-12-28T09:00:00-03:00', venceEn: null }, ahora)).toBeNull();
    expect(atrasoOrden({ estado: 'finalizada', programadaPara: null, venceEn: '2026-12-28T09:00:00-03:00' }, ahora)).toBeNull();
    expect(textoAtraso({ tipo: 'atrasada', horas: 50 })).toBe('Atrasada 2 días');
  });

  it('ofrece solo las transiciones que permite la base', () => {
    expect(accionesDisponibles('asignada')).toEqual(['en_curso']);
    expect(accionesDisponibles('en_curso')).toEqual(['finalizada', 'pausada']);
    expect(accionesDisponibles('finalizada')).toEqual([]);
    expect(accionesDisponibles('nueva')).toEqual([]);
    expect(textoAccion('en_curso', 'asignada')).toBe('Iniciar');
    expect(textoAccion('en_curso', 'pausada')).toBe('Seguir con la OT');
  });

  it('convierte la fila de la base', () => {
    const o = aOrden({ id: 'x', numero: 7, titulo: 'Horno', estado: 'pausada', prioridad: 'alta', tipo: 'preventiva', locales: { nombre: 'Palermo' }, version: 3 });
    expect(o).toMatchObject({ local: 'Palermo', programadaPara: null, descripcion: null, version: 3 });
  });
});
