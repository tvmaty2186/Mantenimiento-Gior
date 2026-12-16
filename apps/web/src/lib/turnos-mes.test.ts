import { describe, expect, it } from 'vitest';
import { diasDelMes, esMes, inicialDia, letraSobre, nombreMes, sumarMes, textoHorarioFicha } from './turnos';

describe('planilla mensual de turnos (ADR 092)', () => {
  it('arma los días del mes', () => {
    expect(diasDelMes('2026-02')).toHaveLength(28);
    expect(diasDelMes('2028-02')).toHaveLength(29);
    expect(diasDelMes('2026-12')[30]).toBe('2026-12-31');
  });
  it('pasa de mes y de año', () => {
    expect(sumarMes('2026-12', 1)).toBe('2027-01');
    expect(sumarMes('2026-01', -1)).toBe('2025-12');
    expect(nombreMes('2026-12')).toBe('Diciembre 2026');
    expect(esMes('2026-13')).toBe(false);
    expect(esMes('2026-07')).toBe(true);
  });
  it('marca el fin de semana', () => {
    expect(inicialDia('2026-12-14')).toEqual({ inicial: 'L', finDeSemana: false, feriado: null });
    expect(inicialDia('2026-12-13')).toEqual({ inicial: 'D', finDeSemana: true, feriado: null });
  });
  it('marca el feriado', () => {
    expect(inicialDia('2026-12-25').feriado).toBe('Navidad');
  });
  it('elige letra legible y muestra el horario', () => {
    expect(letraSobre('#1d4ed8')).toBe('#ffffff');
    expect(letraSobre('#fde047')).toBe('#000000');
    expect(textoHorarioFicha({ horaDesde: '17:00', horaHasta: '01:00' })).toBe('17:00 a 01:00');
    expect(textoHorarioFicha({ horaDesde: null, horaHasta: null })).toBe('Todo el día');
  });
});
