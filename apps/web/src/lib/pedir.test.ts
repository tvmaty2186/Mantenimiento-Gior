import { describe, expect, it, vi } from 'vitest';
import type { OrdenResumen, Repositorio } from './datos/tipos';
import { OT_ABIERTAS, OT_VIVAS, juntar, ordenesDeHoyYPeriodo, ticketsDeHoyYPeriodo } from './pedir';

const o = (id: string, numero: number) => ({ id, numero }) as OrdenResumen;

describe('pedir solo lo que se muestra (ADR 185)', () => {
  it('junta las tandas sin repetir, de la más nueva a la más vieja', () => {
    expect(juntar([o('a', 1), o('c', 3)], [o('c', 3), o('b', 2)]).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });
  it('las vivas incluyen las que esperan validación, y ninguna cerrada', () => {
    expect(OT_VIVAS).toEqual([...OT_ABIERTAS, 'finalizada']);
  });
  it('los indicadores piden lo de hoy y lo del período, nunca toda la historia', async () => {
    const ordenes = vi.fn(async () => [o('a', 1)]);
    const tickets = vi.fn(async () => []);
    const repo = { ordenes, tickets } as unknown as Repositorio;
    const p = { desdeIso: '2026-12-01T03:00:00Z', hastaIso: '2026-12-31T03:00:00Z' };
    expect(await ordenesDeHoyYPeriodo(repo, 'e', p, { localId: 'l' })).toHaveLength(1);
    await ticketsDeHoyYPeriodo(repo, 'e', p);
    expect(ordenes.mock.calls).toEqual([
      ['e', { localId: 'l', estados: OT_VIVAS }],
      ['e', { localId: 'l', creadasDesde: p.desdeIso, creadasHasta: p.hastaIso }],
    ]);
    expect(tickets.mock.calls).toEqual([
      ['e', { estados: ['abierto', 'en_revision'] }],
      ['e', { creadosDesde: p.desdeIso, creadosHasta: p.hastaIso }],
    ]);
  });
});
