import { describe, expect, it } from 'vitest';
import { fechaPlan, proximaRealizada, fechasDelAnio, textoFrecuencia } from '../src/planes';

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

describe('fechasDelAnio (calendario preventivo)', () => {
  it('mensual del 31 cae a fin de mes en los meses cortos', () => {
    const m = fechasDelAnio({ fechaInicio: '2026-12-31', frecuencia: 'mensual', cada: 1 }, 2027);
    expect(m.map((x) => x.length)).toEqual(Array(12).fill(1));
    expect(m[1]).toEqual(['2027-02-28']);
    expect(m[2]).toEqual(['2027-03-31']);
  });
  it('trimestral que empieza en el medio del año', () => {
    const m = fechasDelAnio({ fechaInicio: '2027-05-10', frecuencia: 'trimestral', cada: 1 }, 2027);
    expect(m.flat()).toEqual(['2027-05-10', '2027-08-10', '2027-11-10']);
  });
  it('diaria de hace años: no recorre todo y da 365', () => {
    const m = fechasDelAnio({ fechaInicio: '2020-01-01', frecuencia: 'diaria', cada: 1 }, 2027);
    expect(m.flat()).toHaveLength(365);
    expect(m[0]![0]).toBe('2027-01-01');
  });
  it('semanal cada 2 y un plan que empieza después del año', () => {
    expect(fechasDelAnio({ fechaInicio: '2026-12-28', frecuencia: 'semanal', cada: 2 }, 2027)[0]).toEqual(['2027-01-11', '2027-01-25']);
    expect(fechasDelAnio({ fechaInicio: '2028-01-01', frecuencia: 'anual', cada: 1 }, 2027).flat()).toEqual([]);
  });
});

describe('proximaRealizada (ADR 075)', () => {
  const plan = { fechaInicio: '2027-03-01', frecuencia: 'mensual' as const, cada: 3 };
  it('sin OT es la primera fecha, nunca antes de hoy', () => {
    expect(proximaRealizada(plan, [], '2027-02-10')).toBe('2027-03-01');
    expect(proximaRealizada(plan, [], '2027-03-20')).toBe('2027-03-20');
  });
  it('con una OT abierta es su día', () => {
    expect(proximaRealizada(plan, [{ estado: 'en_curso', programada: '2027-03-01', finalizada: null }], '2027-03-20')).toBe('2027-03-01');
  });
  it('terminada, cuenta desde el día en que se hizo; cancelada, desde el programado', () => {
    const hecha = { estado: 'validada', programada: '2027-03-01', finalizada: '2027-03-25' };
    expect(proximaRealizada(plan, [hecha], '2027-03-26')).toBe('2027-06-25');
    const cancelada = { estado: 'cancelada', programada: '2027-03-01', finalizada: null };
    expect(proximaRealizada(plan, [cancelada], '2027-03-26')).toBe('2027-06-01');
  });
});
