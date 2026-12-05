import { describe, expect, it } from 'vitest';
import { fechaPlan, textoFrecuencia } from '../src/planes';

describe('fechaPlan (igual que privado.fecha_plan)', () => {
  it('mensual desde el 31 no se corre', () => {
    expect(fechaPlan('2027-01-31', 'mensual', 1, 1)).toBe('2027-02-28');
    expect(fechaPlan('2027-01-31', 'mensual', 1, 2)).toBe('2027-03-31');
    expect(fechaPlan('2028-01-31', 'mensual', 1, 1)).toBe('2028-02-29');
  });
  it('días, semanas, trimestres y años', () => {
    expect(fechaPlan('2027-01-01', 'semanal', 2, 3)).toBe('2027-02-12');
    expect(fechaPlan('2026-12-30', 'diaria', 1, 3)).toBe('2027-01-02');
    expect(fechaPlan('2027-01-15', 'trimestral', 1, 1)).toBe('2027-04-15');
    expect(fechaPlan('2027-11-15', 'semestral', 1, 1)).toBe('2028-05-15');
    expect(fechaPlan('2028-02-29', 'anual', 1, 1)).toBe('2029-02-28');
  });
});

describe('textoFrecuencia', () => {
  it('arma el texto en castellano', () => {
    expect(textoFrecuencia('diaria', 1)).toBe('Todos los días');
    expect(textoFrecuencia('semanal', 2)).toBe('Cada 2 semanas');
    expect(textoFrecuencia('mensual', 1)).toBe('Cada mes');
    expect(textoFrecuencia('trimestral', 1)).toBe('Cada 3 meses');
    expect(textoFrecuencia('anual', 1)).toBe('Cada año');
  });
});
