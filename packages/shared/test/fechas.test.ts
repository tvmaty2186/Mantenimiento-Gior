import { describe, expect, it } from 'vitest';
import {
  diaMesHoraLatina, fechaHoraLatina, fechaLatina, horaLatina, latinoAValor, mascaraFecha, valorALatino,
} from '../src/fechas';

describe('mostrar fechas (dd/mm/aaaa, 24 h, hora de Argentina)', () => {
  it('día y fecha con hora', () => {
    expect(fechaLatina('2026-12-07')).toBe('07/12/2026');
    expect(fechaHoraLatina('2026-12-07T17:05:00Z')).toBe('07/12/2026 14:05');
    expect(horaLatina('2026-12-07T23:30:00Z')).toBe('20:30');
    expect(diaMesHoraLatina('2026-12-07T17:05:00Z')).toBe('07/12 14:05');
  });
  it('cambia de día según Argentina, no según UTC', () => {
    expect(fechaLatina('2026-12-08T01:00:00Z')).toBe('07/12/2026');
    expect(fechaHoraLatina('2026-12-08T01:00:00Z')).toBe('07/12/2026 22:00');
  });
  it('vacío o inválido → texto vacío', () => {
    expect(fechaLatina(null)).toBe('');
    expect(fechaHoraLatina('cualquier cosa')).toBe('');
  });
});

describe('editar fechas', () => {
  it('valor técnico → texto', () => {
    expect(valorALatino('2026-12-07', 'fecha')).toBe('07/12/2026');
    expect(valorALatino('2026-12-07T08:30', 'fecha_hora')).toBe('07/12/2026 08:30');
    expect(valorALatino('09:00:00', 'hora')).toBe('09:00');
    expect(valorALatino('07/12/2026', 'fecha')).toBe('07/12/2026');
  });
  it('texto → valor técnico', () => {
    expect(latinoAValor('07/12/2026', 'fecha')).toBe('2026-12-07');
    expect(latinoAValor('7/1/2027', 'fecha')).toBe('2027-01-07');
    expect(latinoAValor('7-1-2027', 'fecha')).toBe('2027-01-07');
    expect(latinoAValor('07/12/2026 20:00', 'fecha_hora')).toBe('2026-12-07T20:00');
    expect(latinoAValor('8:5', 'hora')).toBe('08:05');
    expect(latinoAValor('', 'fecha')).toBeNull();
  });
  it('rechaza fechas que no existen o incompletas', () => {
    expect(latinoAValor('31/02/2026', 'fecha')).toBeUndefined();
    expect(latinoAValor('12/13/2026', 'fecha')).toBeUndefined();
    expect(latinoAValor('07/12/26', 'fecha')).toBeUndefined();
    expect(latinoAValor('07/12/2026', 'fecha_hora')).toBeUndefined();
    expect(latinoAValor('24:00', 'hora')).toBeUndefined();
    expect(latinoAValor('2026-12-07', 'fecha')).toBeUndefined();
  });
  it('máscara mientras se escribe', () => {
    expect(mascaraFecha('07122026', 'fecha')).toBe('07/12/2026');
    expect(mascaraFecha('071', 'fecha')).toBe('07/1');
    expect(mascaraFecha('07', 'fecha')).toBe('07');
    expect(mascaraFecha('07/', 'fecha')).toBe('07/');
    expect(mascaraFecha('7/12/2026', 'fecha')).toBe('7/12/2026');
    expect(mascaraFecha('0712202620001', 'fecha_hora')).toBe('07/12/2026 20:00');
    expect(mascaraFecha('2000', 'hora')).toBe('20:00');
    expect(mascaraFecha('07/12/2026 20:00', 'fecha_hora')).toBe('07/12/2026 20:00');
    expect(mascaraFecha('071220269999', 'fecha')).toBe('07/12/2026');
  });
});
