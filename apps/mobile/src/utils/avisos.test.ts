import { describe, expect, it } from 'vitest';
import { rutaDeAviso } from './avisos';

const ID = '3f1c2a9e-1b2c-4d5e-8f90-123456789abc';

describe('rutaDeAviso', () => {
  it('abre la OT del aviso', () => {
    expect(rutaDeAviso({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/ot/${ID}`);
    expect(rutaDeAviso({ enlace: `/admin/ordenes/${ID}` })).toBe(`/ot/${ID}`);
  });
  it('sin OT, va a la lista', () => {
    expect(rutaDeAviso({ entidad: 'entregas', entidad_id: ID, enlace: '/admin/entregas' })).toBe('/');
    expect(rutaDeAviso({ enlace: '/admin/ordenes/nueva' })).toBe('/');
    expect(rutaDeAviso(null)).toBe('/');
  });
});
