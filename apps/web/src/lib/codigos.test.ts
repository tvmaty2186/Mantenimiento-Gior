import { describe, expect, it } from 'vitest';
import { buscarPorCodigo, claveCodigo, coincideCodigo } from './codigos';

const lista = [
  { id: 'her-1', codigo: 'TAL-01' },
  { id: 'her-2', codigo: 'PIN-01' },
  { id: 'eq-3', codigo: 'EQ-000003' },
];

describe('códigos escritos o escaneados', () => {
  it('saca guiones y ceros a la izquierda', () => {
    expect(claveCodigo('EQ-000003')).toBe('EQ3');
    expect(claveCodigo('tal-01')).toBe('TAL1');
    expect(claveCodigo('EQ-000030')).toBe('EQ30');
  });
  it('encuentra por QR, por código y sin ceros', () => {
    expect(buscarPorCodigo('https://gior.app/admin/herramientas/her-2', lista)?.id).toBe('her-2');
    expect(buscarPorCodigo('tal-01', lista)?.id).toBe('her-1');
    expect(buscarPorCodigo('TAL1', lista)?.id).toBe('her-1');
    expect(buscarPorCodigo('EQ-3', lista)?.id).toBe('eq-3');
    expect(buscarPorCodigo('XYZ', lista)).toBeNull();
    expect(buscarPorCodigo('   ', lista)).toBeNull();
  });
  it('coincide para el buscador de las tablas', () => {
    expect(coincideCodigo('EQ-000003', 'EQ-3')).toBe(true);
    expect(coincideCodigo('EQ-000003', '3')).toBe(true);
    expect(coincideCodigo('EQ-000030', 'EQ-3')).toBe(true);
    expect(coincideCodigo('EQ-000003', '')).toBe(false);
  });
});
