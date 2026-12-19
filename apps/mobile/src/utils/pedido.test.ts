import { describe, expect, it } from 'vitest';
import { enlaceTelefono, textosPedido } from './pedido';

describe('lo que mandó el local (ADR 137)', () => {
  it('arma los textos de peligro, qué pasa y horario', () => {
    expect(textosPedido({ peligros: ['agua_electricidad'], sintomas: ['no_enfria', 'pierde_agua'], horario: 'antes_abrir', horarioDetalle: null })).toEqual({
      peligros: 'Agua cerca de la luz',
      quePasa: 'No enfría, Pierde agua',
      horario: 'Antes de abrir',
    });
  });
  it('con otro horario usa lo que escribió; sin datos, null', () => {
    expect(textosPedido({ peligros: [], sintomas: [], horario: 'otro', horarioDetalle: 'Martes 8 a 10' })).toEqual({ peligros: null, quePasa: null, horario: 'Martes 8 a 10' });
    expect(textosPedido({ peligros: [], sintomas: [], horario: null, horarioDetalle: null }).horario).toBeNull();
  });
  it('deja solo números y + en el teléfono', () => {
    expect(enlaceTelefono('+54 11 4567-8901')).toBe('tel:+541145678901');
  });
});
