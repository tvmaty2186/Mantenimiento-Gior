import { describe, expect, it } from 'vitest';
import { enlaceTelefono, resumenPedido, textosPedido } from './pedido';

describe('lo que mandó el local (ADR 137)', () => {
  it('arma los textos de peligro, qué pasa y horario', () => {
    expect(textosPedido({ peligros: ['agua_electricidad'], sintomas: ['no_enfria', 'pierde_agua'], horario: 'antes_abrir', horarioDetalle: null })).toEqual({
      peligros: 'Agua cerca de la luz',
      quePasa: 'No enfría, Pierde agua',
      horario: 'Antes de abrir',
      funciona: null,
      afecta: null,
      desde: null,
    });
  });
  it('con otro horario usa lo que escribió; sin datos, null', () => {
    expect(textosPedido({ peligros: [], sintomas: [], horario: 'otro', horarioDetalle: 'Martes 8 a 10' })).toMatchObject({ peligros: null, quePasa: null, horario: 'Martes 8 a 10' });
    expect(textosPedido({ peligros: [], sintomas: [], horario: null, horarioDetalle: null }).horario).toBeNull();
  });
  it('deja solo números y + en el teléfono', () => {
    expect(enlaceTelefono('+54 11 4567-8901')).toBe('tel:+541145678901');
  });
  it('funciona, afecta la venta y desde cuándo, como en el panel (ADR 138)', () => {
    const t = textosPedido({ peligros: [], sintomas: [], horario: null, horarioDetalle: null, funciona: 'a_medias', afectaVenta: 'paro_sector', desde: 'ayer' });
    expect([t.funciona, t.afecta, t.desde]).toEqual(['A medias', 'Paramos un sector', 'Ayer']);
  });
  it('nunca muestra el valor crudo de la base y resume en una línea (ADR 180)', () => {
    const t = textosPedido({ peligros: [], sintomas: ['no_calienta'], horario: 'cualquier_hora', horarioDetalle: null, funciona: 'a_medias', afectaVenta: 'muy_poco', desde: 'ayer' });
    expect(t.afecta).toBe('Muy poco');
    expect(t.horario).toBe('Cualquier hora');
    expect(resumenPedido(t)).toBe('No calienta · Funciona: a medias · Afecta la venta: muy poco · Desde cuándo: ayer');
  });
});
