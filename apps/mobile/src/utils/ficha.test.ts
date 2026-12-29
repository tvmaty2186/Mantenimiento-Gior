import { describe, expect, it } from 'vitest';
import { aFicha } from './ficha';

describe('aFicha (ADR 138)', () => {
  it('pasa lo que manda la base a lo que usa la app', () => {
    const f = aFicha({
      atencion: 'inmediata',
      especialidad: 'Frío',
      creada_en: '2026-12-19T10:00:00Z',
      tecnicos: [{ nombre: 'Tamara', principal: true }],
      archivos: [
        { id: 'a', nombre: 'foto.jpg', tipo_mime: 'image/jpeg', fecha: '2026-12-19T11:00:00Z' },
        { id: 'b', nombre: 'informe.pdf', tipo_mime: 'application/pdf', fecha: '2026-12-19T12:00:00Z' },
      ],
      ticket_id: 't1',
      proveedor: 'Destapes del Sur',
      puede_asignar: true,
    });
    expect(f.proveedor).toBe('Destapes del Sur');
    expect(f.puedeAsignar).toBe(true);
    expect(f.atencion).toBe('inmediata');
    expect(f.especialidad).toBe('Frío');
    expect(f.archivos.map((a) => a.esFoto)).toEqual([true, false]);
    expect(f.ticketId).toBe('t1');
    expect(f.comentarios).toEqual([]);
    expect(f.mensajes).toEqual([]);
  });
  it('sin atención ni pedido: programada y sin mensajes', () => {
    const f = aFicha({});
    expect(f.proveedor).toBeNull();
    expect(f.puedeAsignar).toBe(false);
    expect(f.atencion).toBe('programada');
    expect(f.ticketId).toBeNull();
    expect(f.iniciadaEn).toBeNull();
  });
});
