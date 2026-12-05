import { describe, expect, it } from 'vitest';
import { diasParaVencer, estadoDocumento } from '../src/documentos';

describe('estadoDocumento', () => {
  it('cuenta los días entre fechas', () => {
    expect(diasParaVencer('2027-01-10', '2027-01-01')).toBe(9);
    expect(diasParaVencer('2026-12-31', '2027-01-01')).toBe(-1);
  });
  it('sin fecha no vence', () => {
    expect(estadoDocumento(null, 30, '2027-01-01')).toBe('sin_vencimiento');
  });
  it('el día del vencimiento todavía vale, el siguiente ya venció', () => {
    expect(estadoDocumento('2027-01-01', 30, '2027-01-01')).toBe('por_vencer');
    expect(estadoDocumento('2027-01-01', 30, '2027-01-02')).toBe('vencido');
  });
  it('avisa dentro de los días de aviso', () => {
    expect(estadoDocumento('2027-01-31', 30, '2027-01-01')).toBe('por_vencer');
    expect(estadoDocumento('2027-02-01', 30, '2027-01-01')).toBe('vigente');
    expect(estadoDocumento('2027-01-02', 0, '2027-01-01')).toBe('vigente');
  });
});
