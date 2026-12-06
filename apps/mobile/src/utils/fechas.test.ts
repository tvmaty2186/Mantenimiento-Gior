import { describe, expect, it } from 'vitest';
import { validarValor, type Campo } from '@gior/shared';
import { aValor, desdeValor, mostrarValor } from './fechas';

const campo = (tipo: 'fecha' | 'hora' | 'fecha_hora') => ({ id: 'c', tipo, etiqueta: 'x', obligatorio: false, config: {} }) as Campo;

describe('fechas del formulario', () => {
  const d = new Date(2026, 11, 6, 9, 5);
  it('genera valores que acepta la validación compartida', () => {
    expect(aValor(d, 'fecha')).toBe('2026-12-06');
    expect(aValor(d, 'hora')).toBe('09:05');
    expect(aValor(d, 'fecha_hora')).toBe('2026-12-06T09:05');
    for (const t of ['fecha', 'hora', 'fecha_hora'] as const) expect(validarValor(campo(t), aValor(d, t))).toBeNull();
  });
  it('vuelve a leer y muestra en formato argentino', () => {
    expect(aValor(desdeValor('2026-12-06T09:05', 'fecha_hora'), 'fecha_hora')).toBe('2026-12-06T09:05');
    expect(aValor(desdeValor('18:30', 'hora'), 'hora')).toBe('18:30');
    expect(mostrarValor('2026-12-06', 'fecha')).toBe('06/12/2026');
    expect(mostrarValor('2026-12-06T09:05', 'fecha_hora')).toBe('06/12/2026 09:05');
    expect(mostrarValor(undefined, 'fecha')).toBe('');
  });
});
