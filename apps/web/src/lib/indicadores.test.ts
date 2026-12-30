import { describe, expect, it } from 'vitest';
import type { Equipo, OrdenResumen, TicketResumen } from '@/lib/datos/tipos';
import { indicadoresLocales, indicadoresTecnicos, porLocalDelTecnico, tecnicosDelLocal } from './indicadores';

const AHORA = Date.parse('2026-12-06T12:00:00Z');
const DESDE = '2026-11-30T03:00:00Z';
const HASTA = '2026-12-07T03:00:00Z';
let n = 0;
const ot = (o: Partial<OrdenResumen>): OrdenResumen =>
  ({
    id: `ot-${++n}`, numero: n, tipo: 'correctiva', localId: 'pal', localNombre: 'Palermo', areaNombre: null,
    estado: 'nueva', tecnicos: [], tecnicoIds: [], creadoEn: '2026-12-01T10:00:00Z', version: 1,
    iniciadaEn: null, finalizadaEn: null, venceEn: null, programadaPara: null, ...o,
  }) as OrdenResumen;
const tk = (localId: string, estado: string, creadoEn = '2026-12-02T00:00:00Z') => ({ localId, estado, creadoEn }) as TicketResumen;
const eq = (localId: string, estado: Equipo['estado'], activo = true) => ({ localId, estado, activo }) as Equipo;

const ordenes = [
  ot({ id: 'medida', estado: 'validada', tecnicoIds: ['t1'], tecnicos: ['Tomás'], iniciadaEn: '2026-12-01T12:00:00Z', finalizadaEn: '2026-12-01T14:00:00Z', venceEn: '2026-12-02T00:00:00Z' }),
  ot({ estado: 'en_curso', tecnicoIds: ['t1'], tecnicos: ['Tomás'], venceEn: '2026-12-03T00:00:00Z', iniciadaEn: '2026-12-01T11:00:00Z' }),
  ot({ estado: 'finalizada', tecnicoIds: ['t2'], tecnicos: ['Tamara'], localId: 'bel', localNombre: 'Belgrano', finalizadaEn: '2026-12-05T00:00:00Z', venceEn: '2026-12-04T00:00:00Z' }),
  ot({ estado: 'nueva', origen: 'recorrida', creadoEn: '2026-12-04T10:00:00Z' }),
  ot({ estado: 'cancelada', tecnicoIds: ['t1'] }),
  ot({ estado: 'asignada', tecnicoIds: ['t1'], tecnicos: ['Tomás'], creadoEn: '2026-10-01T10:00:00Z' }),
];

describe('indicadoresLocales', () => {
  const r = indicadoresLocales(
    [{ id: 'pal', nombre: 'Palermo' }, { id: 'bel', nombre: 'Belgrano' }, { id: 'sin', nombre: 'Sin nada' }],
    ordenes,
    [tk('pal', 'abierto'), tk('pal', 'resuelto'), tk('bel', 'en_revision', '2026-01-01T00:00:00Z')],
    [eq('pal', 'fuera_de_servicio'), eq('pal', 'con_falla'), eq('pal', 'fuera_de_servicio', false), eq('bel', 'operativo')],
    DESDE, HASTA, AHORA,
    { pal: '2026-08-04T10:00:00Z' },
  );
  const pal = r.find((l) => l.id === 'pal')!;

  it('cuenta cómo está ahora (sin cortar por período ni contar canceladas)', () => {
    expect(pal.ahora).toMatchObject({ abiertas: 3, vencidas: 1, porValidar: 0, ticketsAbiertos: 1, equiposFuera: 1, equiposConFalla: 1 });
    // La última recorrida puede ser anterior al período: viene aparte (ADR 185).
    expect(pal.ahora.ultimaRecorrida).toBe('2026-08-04T10:00:00Z');
  });

  it('el período usa solo lo creado entre las fechas', () => {
    expect(pal.periodo).toMatchObject({ creadas: 3, terminadas: 1, tickets: 2, recorridas: 1, respuestaHoras: 1.5 });
    expect(r.find((l) => l.id === 'bel')!.periodo).toMatchObject({ creadas: 1, tickets: 0, fueraDePlazo: 1 });
  });

  it('muestra también los locales sin movimiento', () => {
    expect(r.find((l) => l.id === 'sin')).toMatchObject({ ahora: { abiertas: 0, ultimaRecorrida: null }, periodo: { creadas: 0 } });
  });
});

describe('indicadoresTecnicos', () => {
  const r = indicadoresTecnicos([{ id: 't1', nombre: 'Tomás' }, { id: 't2', nombre: 'Tamara' }, { id: 't3', nombre: 'Teo' }], ordenes, DESDE, HASTA, AHORA, { medida: 90 }, { t1: '2026-07-01T14:00:00Z' });

  it('cuenta lo que tiene ahora y lo del período', () => {
    expect(r[0]).toMatchObject({
      ahora: { abiertas: 2, enCurso: 1, vencidas: 1, porValidar: 0 },
      periodo: { asignadas: 2, terminadas: 1, aTiempo: 100, trabajoHoras: 1.5, respuestaHoras: 1.5, locales: 1 },
      ultimaTerminada: '2026-07-01T14:00:00Z',
    });
  });

  it('a tiempo compara el fin con el vencimiento', () => {
    expect(r[1]!.periodo).toMatchObject({ terminadas: 1, aTiempo: 0, fueraDePlazo: 1 });
    expect(r[1]!.ahora.porValidar).toBe(1);
  });

  it('muestra también a quien no tuvo OT', () => {
    expect(r[2]).toMatchObject({ periodo: { asignadas: 0, aTiempo: null, trabajoHoras: null }, ultimaTerminada: null });
  });
});

describe('cruces', () => {
  it('locales de un técnico y técnicos de un local', () => {
    expect(porLocalDelTecnico('t1', ordenes, DESDE, HASTA)).toEqual([{ id: 'pal', local: 'Palermo', ots: 2, terminadas: 1 }]);
    expect(tecnicosDelLocal('bel', ordenes, DESDE, HASTA)).toEqual([{ id: 't2', tecnico: 'Tamara', ots: 1, terminadas: 1 }]);
  });
});
