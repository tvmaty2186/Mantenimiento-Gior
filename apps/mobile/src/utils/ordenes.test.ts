import { describe, expect, it } from 'vitest';
import { accionesDisponibles, aOrden, codigoOrden, ordenarOrdenes, textoAccion, type OrdenApp } from './ordenes';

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
