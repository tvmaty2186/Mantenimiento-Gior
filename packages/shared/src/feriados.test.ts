import { describe, expect, it } from 'vitest';
import { feriado, feriadosDelAnio } from './feriados';

describe('feriados', () => {
  it('marca los fijos', () => {
    expect(feriado('2026-12-08')).toBe('Inmaculada Concepción');
    expect(feriado('2026-12-25')).toBe('Navidad');
    expect(feriado('2026-12-09')).toBeNull();
  });
  it('calcula Carnaval y Viernes Santo con la Pascua', () => {
    expect(feriado('2026-02-16')).toBe('Carnaval');
    expect(feriado('2026-02-17')).toBe('Carnaval');
    expect(feriado('2026-04-03')).toBe('Viernes Santo');
    expect(feriado('2027-03-26')).toBe('Viernes Santo');
  });
  it('mueve los trasladables al lunes', () => {
    expect(feriado('2026-06-15')).toBe('Paso a la Inmortalidad de Güemes');
    expect(feriado('2026-11-23')).toBe('Día de la Soberanía Nacional');
    expect(feriado('2026-11-20')).toBeNull();
  });
  it('trae todos los del año', () => {
    expect(feriadosDelAnio(2027).size).toBeGreaterThanOrEqual(15);
  });
});
