import { describe, expect, it } from 'vitest';
import { agruparAvisos, hace, partirCuerpo, textoAccion, unirRepetidos } from './avisos-lista';
import type { Notificacion } from './datos/tipos';

const AHORA = Date.parse('2026-12-30T15:00:00-03:00');
const aviso = (x: Partial<Notificacion> & Pick<Notificacion, 'id' | 'tipo'>): Notificacion => ({
  titulo: 'Algo', cuerpo: null, enlace: null, entidadId: null, leida: false, creadoEn: '2026-12-30T14:00:00-03:00', ...x,
});

describe('bandeja de avisos en tarjetas (ADR 182)', () => {
  it('separa el código del final y dice hoy o mañana', () => {
    expect(partirCuerpo('Palermo · 31/12 a las 10:00 · OT-000012', AHORA)).toEqual({ detalle: 'Palermo · Mañana a las 10:00', codigo: 'OT-000012' });
    expect(partirCuerpo('Palermo · 30/12 · OT-000012', AHORA).detalle).toBe('Palermo · Hoy');
    expect(partirCuerpo('Sin código', AHORA)).toEqual({ detalle: 'Sin código', codigo: '' });
  });

  it('hora chica: hace minutos, horas, ayer o el día', () => {
    expect(hace('2026-12-30T14:55:00-03:00', AHORA)).toBe('Hace 5 min');
    expect(hace('2026-12-30T12:00:00-03:00', AHORA)).toBe('Hace 3 h');
    expect(hace('2026-12-29T18:05:00-03:00', AHORA)).toBe('Ayer 18:05');
    expect(hace('2026-12-20T11:00:00-03:00', AHORA)).toBe('20/12 11:00');
  });

  it('agrupa por día y pone lo urgente sin leer primero', () => {
    const g = agruparAvisos([
      aviso({ id: 'a', tipo: 'ticket.nuevo' }),
      aviso({ id: 'b', tipo: 'ot.inmediata' }),
      aviso({ id: 'c', tipo: 'ot.sin_atender', creadoEn: '2026-12-28T10:00:00-03:00' }),
      aviso({ id: 'd', tipo: 'ticket.nuevo', creadoEn: '2026-12-29T10:00:00-03:00' }),
      aviso({ id: 'e', tipo: 'ticket.nuevo', creadoEn: '2026-12-01T10:00:00-03:00' }),
    ], AHORA);
    expect(g.map((s) => [s.titulo, s.avisos.map((a) => a.id).join('')])).toEqual([['Urgente', 'c'], ['Hoy', 'ba'], ['Ayer', 'd'], ['Antes', 'e']]);
  });

  it('un aviso por hecho: "Trabajo nuevo" queda tapado por "Asignamos a…" del mismo trabajo', () => {
    const lista = unirRepetidos([
      aviso({ id: 'tec', tipo: 'local.tecnico', entidadId: 'ot-1', creadoEn: '2026-12-30T14:01:00-03:00', leida: true }),
      aviso({ id: 'nueva', tipo: 'local.ot_nueva', entidadId: 'ot-1' }),
      aviso({ id: 'otra', tipo: 'local.ot_nueva', entidadId: 'ot-2' }),
    ]);
    expect(lista.map((a) => a.id)).toEqual(['tec', 'otra']);
    expect(lista[0]).toMatchObject({ juntos: ['nueva'], leida: false });
  });

  it('el botón dice lo que hay que hacer; en el portal, ver el pedido', () => {
    expect(textoAccion({ tipo: 'ot.para_asignar', enlace: '/admin/ordenes/x' }, '/admin')).toBe('Asignar');
    expect(textoAccion({ tipo: 'ot.finalizada', enlace: '/admin/ordenes/x' }, '/admin')).toBe('Validar');
    expect(textoAccion({ tipo: 'ticket.nuevo', enlace: '/admin/tickets/x' }, '/admin')).toBe('Ver ticket');
    expect(textoAccion({ tipo: 'local.tecnico', enlace: '/admin/ordenes/x' }, '/local')).toBe('Ver pedido');
    expect(textoAccion({ tipo: 'turnos.publicados', enlace: null }, '/admin')).toBeNull();
  });
});
