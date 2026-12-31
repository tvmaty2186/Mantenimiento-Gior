import { describe, expect, it } from 'vitest';
import { abiertoInicial, cerrarAbierto, lineaMaterial, problemaMaterial, problemaRenglonPedido } from './renglones';

const m = (descripcion: string, cantidad: string) => ({ descripcion, cantidad, unidad: 'l' });
const vacio = (r: { descripcion: string; cantidad: string }) => !r.descripcion.trim() && !r.cantidad.trim();

describe('renglones que se confirman de a uno (ADR 196)', () => {
  it('dice qué falta para confirmar', () => {
    expect(problemaMaterial(m('', '1'))).toBe('Escribí qué material es.');
    expect(problemaMaterial(m('Pintura', '0'))).toBe('La cantidad tiene que ser mayor que cero.');
    expect(problemaMaterial(m('Pintura', '1,5'))).toBeNull();
    expect(problemaRenglonPedido({ articuloId: 'a1', descripcion: '', cantidad: '2' })).toBeNull();
    expect(problemaRenglonPedido({ articuloId: null, descripcion: '', cantidad: '2' })).toBe('Elegí un artículo o escribí qué necesitás.');
  });
  it('la línea del renglón confirmado', () => {
    expect(lineaMaterial('1,5', 'kg', ' Cemento ')).toBe('1,5 kg · Cemento');
    expect(lineaMaterial('2', '', 'Tornillo')).toBe('2 u · Tornillo');
  });
  it('al abrir, queda abierto el primero a medias', () => {
    expect(abiertoInicial([m('A', '1'), m('B', '')], problemaMaterial)).toBe(1);
    expect(abiertoInicial([m('A', '1')], problemaMaterial)).toBeNull();
    expect(abiertoInicial([m('', '')], problemaMaterial)).toBe(0);
  });
  it('cerrar el abierto: bien sigue, vacío se descarta, a medias frena', () => {
    const l = [m('A', '1'), m('', '')];
    expect(cerrarAbierto(l, 0, vacio, problemaMaterial)).toEqual({ ok: true, lista: l, quitado: null });
    expect(cerrarAbierto(l, 1, vacio, problemaMaterial)).toEqual({ ok: true, lista: [l[0]], quitado: 1 });
    expect(cerrarAbierto([m('A', '')], 0, vacio, problemaMaterial)).toEqual({ ok: false, error: 'La cantidad tiene que ser mayor que cero.' });
    expect(cerrarAbierto(l, null, vacio, problemaMaterial).ok).toBe(true);
  });
});
