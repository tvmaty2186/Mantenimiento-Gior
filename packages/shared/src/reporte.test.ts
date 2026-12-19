import { describe, expect, it } from 'vitest';
import { telefonoValido, tituloDelReporte, urgenciaDelReporte } from './reporte';

describe('urgenciaDelReporte', () => {
  it('con peligro es urgente, aunque funcione', () => {
    expect(urgenciaDelReporte({ peligros: ['olor_gas'], funciona: 'si', afectaVenta: 'no' })).toBe('urgente');
  });
  it('un sector parado es urgente', () => {
    expect(urgenciaDelReporte({ peligros: [], funciona: 'a_medias', afectaVenta: 'paro_sector' })).toBe('urgente');
  });
  it('no funciona y afecta la venta: alta', () => {
    expect(urgenciaDelReporte({ peligros: [], funciona: 'no', afectaVenta: 'un_poco' })).toBe('alta');
  });
  it('no funciona pero no afecta la venta: media', () => {
    expect(urgenciaDelReporte({ peligros: [], funciona: 'no', afectaVenta: 'no' })).toBe('media');
  });
  it('funciona a medias y no afecta: baja', () => {
    expect(urgenciaDelReporte({ peligros: [], funciona: 'a_medias', afectaVenta: 'no' })).toBe('baja');
  });
});

describe('tituloDelReporte', () => {
  it('junta el equipo y los síntomas', () => {
    expect(tituloDelReporte('Heladera 2', ['No enfría', 'Pierde agua'])).toBe('Heladera 2 – No enfría, Pierde agua');
  });
  it('sin síntomas queda el equipo', () => {
    expect(tituloDelReporte(' Gas ', [])).toBe('Gas');
  });
  it('no pasa de 120 caracteres', () => {
    const t = tituloDelReporte('x'.repeat(110), ['No enfría', 'Pierde agua']);
    expect(t.length).toBe(120);
    expect(t.endsWith('…')).toBe(true);
  });
});

describe('telefonoValido', () => {
  it('acepta los formatos comunes', () => {
    expect(telefonoValido('11 4567-8901')).toBe(true);
    expect(telefonoValido('+54 9 11 4567 8901')).toBe(true);
    expect(telefonoValido('(011) 4567-8901')).toBe(true);
  });
  it('rechaza texto o muy corto', () => {
    expect(telefonoValido('llamar')).toBe(false);
    expect(telefonoValido('123')).toBe(false);
  });
});
