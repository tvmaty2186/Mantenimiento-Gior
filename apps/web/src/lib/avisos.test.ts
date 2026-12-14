import { describe, expect, it } from 'vitest';
import type { OrdenResumen, TicketResumen } from './datos/tipos';
import { avisosPorLocal } from './avisos';

const ticket = (localId: string, estado: TicketResumen['estado'], areaId: string | null = null) =>
  ({ localId, estado, areaId }) as TicketResumen;
const orden = (localId: string, estado: OrdenResumen['estado'], atencion: OrdenResumen['atencion'], areaId: string | null = null) =>
  ({ localId, estado, atencion, areaId }) as OrdenResumen;

describe('avisosPorLocal (ADR 089)', () => {
  it('cuenta tickets abiertos y OT inmediatas como pedidos de asistencia, y OT programadas como tareas', () => {
    const avisos = avisosPorLocal(
      [ticket('a', 'abierto'), ticket('a', 'en_revision'), ticket('a', 'resuelto'), ticket('b', 'convertido_en_ot')],
      [orden('a', 'asignada', 'inmediata'), orden('b', 'nueva', 'programada'), orden('b', 'finalizada', 'programada'), orden('c', 'cancelada', 'inmediata')],
    );
    expect(avisos.get('a')).toEqual({ asistencia: 3, programadas: 0 });
    expect(avisos.get('b')).toEqual({ asistencia: 0, programadas: 1 });
    expect(avisos.has('c')).toBe(false);
  });

  it('filtra por especialidad', () => {
    const avisos = avisosPorLocal([ticket('a', 'abierto', 'plo'), ticket('a', 'abierto', 'ele')], [orden('a', 'pausada', 'programada', 'plo')], 'plo');
    expect(avisos.get('a')).toEqual({ asistencia: 1, programadas: 1 });
  });
});
