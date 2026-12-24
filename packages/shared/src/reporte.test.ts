import { describe, expect, it } from 'vitest';
import { telefonoValido, tituloDelReporte } from './reporte';

describe('tituloDelReporte', () => {
  it('junta el equipo y lo que escribió', () => {
    expect(tituloDelReporte(' Heladera 2 ', 'No enfría desde anoche')).toBe('Heladera 2 – No enfría desde anoche');
  });
  it('sin equipo ni especialidad queda lo que escribió, solo el primer renglón', () => {
    expect(tituloDelReporte('', ' Se cayó  una baldosa\nEstá en la entrada')).toBe('Se cayó una baldosa');
  });
  it('corta en una palabra y no pasa de 120 caracteres', () => {
    expect(tituloDelReporte('Horno', 'Se apaga solo a los diez minutos, hay que prenderlo de nuevo y vuelve a pasar')).toBe(
      'Horno – Se apaga solo a los diez minutos, hay que prenderlo de…');
    expect(tituloDelReporte('x'.repeat(100), 'y'.repeat(100)).length).toBeLessThanOrEqual(120);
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
