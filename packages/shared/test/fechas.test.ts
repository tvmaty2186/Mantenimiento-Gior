import { describe, expect, it } from 'vitest';
import {
  cuandoFue, diaMesHoraLatina, esSinHora, fechaHoraLatina, fechaLatina, fechaProgramadaLatina, horaLatina, horaProgramada, HORAS_PROGRAMADA,
  latinoAValor, mascaraFecha, unirFechaHora, valorALatino,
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

describe('OT sin hora (ADR 133)', () => {
  it('00:00 de Argentina es "sin hora": se muestra solo el día', () => {
    expect(esSinHora('2026-12-21T03:00:00.000Z')).toBe(true);
    expect(fechaProgramadaLatina('2026-12-21T03:00:00.000Z')).toBe('21/12/2026');
    expect(horaProgramada('2026-12-21T03:00:00.000Z')).toBe('');
    expect(fechaProgramadaLatina('2026-12-21T17:30:00.000Z')).toBe('21/12/2026 14:30');
    expect(horaProgramada('2026-12-21T17:30:00.000Z')).toBe('14:30');
  });

  it('une día y hora; sin hora va a las 00:00; hora sin día o valores malos no pasan', () => {
    expect(unirFechaHora('2026-12-21', '14:30')).toBe('2026-12-21T14:30');
    expect(unirFechaHora('2026-12-21', '')).toBe('2026-12-21T00:00');
    expect(unirFechaHora('', '')).toBeNull();
    expect(unirFechaHora('', '10:00')).toBeUndefined();
    expect(unirFechaHora('2026-02-30', '')).toBeUndefined();
    expect(unirFechaHora('2026-12-21', '25:00')).toBeUndefined();
  });

  it('la lista de horas va cada 15 minutos y no ofrece 00:00', () => {
    expect(HORAS_PROGRAMADA[0]).toBe('00:15');
    expect(HORAS_PROGRAMADA.at(-1)).toBe('23:45');
    expect(HORAS_PROGRAMADA).not.toContain('00:00');
    expect(HORAS_PROGRAMADA).toHaveLength(95);
  });
});

describe('cuandoFue', () => {
  const ahora = new Date('2026-12-24T20:00:00Z');
  it('hoy, ayer o la fecha, con la hora de Argentina', () => {
    expect(cuandoFue('2026-12-24T17:20:00Z', ahora)).toBe('hoy 14:20');
    expect(cuandoFue('2026-12-24T02:59:00Z', ahora)).toBe('ayer 23:59');
    expect(cuandoFue('2026-12-22T11:05:00Z', ahora)).toBe('22/12/2026 08:05');
  });
});
