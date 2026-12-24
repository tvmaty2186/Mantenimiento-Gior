import { describe, expect, it } from 'vitest';
import type { OrdenResumen, TicketResumen } from '@/lib/datos/tipos';
import { calcularReporte, fueraDePlazo } from './reportes';

const AHORA = Date.parse('2026-12-06T12:00:00Z');
let n = 0;
const ot = (o: Partial<OrdenResumen>): OrdenResumen =>
  ({
    id: `ot-${++n}`, numero: n, tipo: 'correctiva', localId: 'pal', localNombre: 'Palermo', areaNombre: null,
    estado: 'nueva', tecnicos: [], tecnicoIds: [], creadoEn: '2026-12-01T10:00:00Z', version: 1,
    iniciadaEn: null, finalizadaEn: null, venceEn: null, programadaPara: null, ...o,
  }) as OrdenResumen;
const tk = (localId: string, creadoEn: string) => ({ localId, localNombre: localId, creadoEn }) as TicketResumen;

describe('calcularReporte', () => {
  const ordenes = [
    ot({ id: 'con-pausa', estado: 'finalizada', tecnicoIds: ['t1'], tecnicos: ['Tomás'], iniciadaEn: '2026-12-01T12:00:00Z', finalizadaEn: '2026-12-01T14:00:00Z' }),
    ot({ estado: 'en_curso', tecnicoIds: ['t1', 't2'], tecnicos: ['Tomás', 'Tamara'], localId: 'bel', localNombre: 'Belgrano', venceEn: '2026-12-02T00:00:00Z' }),
    ot({ estado: 'cancelada' }),
    ot({ creadoEn: '2026-10-01T10:00:00Z' }),
  ];
  const r = calcularReporte(ordenes, [tk('pal', '2026-12-02T00:00:00Z'), tk('pal', '2026-01-01T00:00:00Z')], '2026-11-30T03:00:00Z', '2026-12-07T03:00:00Z', AHORA, { 'con-pausa': 45 });

  it('cuenta solo lo creado en el período y deja afuera las canceladas', () => {
    expect(r.totales.creadas).toBe(2);
    expect(r.totales.tickets).toBe(1);
  });

  it('arma una fila por local', () => {
    const pal = r.locales.find((l) => l.id === 'pal')!;
    expect(pal).toMatchObject({ creadas: 1, terminadas: 1, abiertas: 0, tickets: 1, respuestaHoras: 2, solucionHoras: 4 });
    expect(r.locales.find((l) => l.id === 'bel')).toMatchObject({ creadas: 1, abiertas: 1, fueraDePlazo: 1 });
  });

  it('las horas de trabajo son las que estuvo en curso, sin las pausas (ADR 158)', () => {
    // De empezar a terminar pasaron 2 horas, pero trabajó 45 minutos.
    expect(r.tecnicos.find((t) => t.id === 't1')?.trabajoHoras).toBe(0.8);
    expect(r.tecnicos.find((t) => t.id === 't2')?.trabajoHoras).toBeNull();
  });

  it('arma una fila por técnico, con todos los asignados', () => {
    expect(r.tecnicos.find((t) => t.id === 't1')).toMatchObject({ asignadas: 2, terminadas: 1, trabajoHoras: 0.8, locales: 2 });
    expect(r.tecnicos.find((t) => t.id === 't2')).toMatchObject({ tecnico: 'Tamara', asignadas: 1, fueraDePlazo: 1 });
  });
});

describe('fueraDePlazo', () => {
  it('terminada después del vencimiento cuenta; sin vencimiento no', () => {
    expect(fueraDePlazo(ot({ estado: 'finalizada', venceEn: '2026-12-01T00:00:00Z', finalizadaEn: '2026-12-02T00:00:00Z' }), AHORA)).toBe(true);
    expect(fueraDePlazo(ot({ estado: 'finalizada', venceEn: '2026-12-03T00:00:00Z', finalizadaEn: '2026-12-02T00:00:00Z' }), AHORA)).toBe(false);
    expect(fueraDePlazo(ot({ estado: 'nueva' }), AHORA)).toBe(false);
  });
});
