import { describe, expect, it } from 'vitest';
import { pantallaDePush, rutaDeAviso } from './avisos';

const ID = '3f1c2a9e-1b2c-4d5e-8f90-123456789abc';

describe('rutaDeAviso', () => {
  it('abre la OT del aviso', () => {
    expect(rutaDeAviso({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/ot/${ID}`);
    expect(rutaDeAviso({ enlace: `/admin/ordenes/${ID}` })).toBe(`/ot/${ID}`);
  });
  it('los del vehículo abren Vehículo asignado; los de coordinación no', () => {
    expect(rutaDeAviso({ tipo: 'vehiculo.multa', entidad: 'vehiculos', entidad_id: ID })).toBe('/vehiculo');
    expect(rutaDeAviso({ tipo: 'vehiculo.gestion', entidad: 'vehiculos', entidad_id: ID })).toBe('/');
  });
  it('sin OT, va a la lista', () => {
    expect(rutaDeAviso({ entidad: 'entregas', entidad_id: ID, enlace: '/admin/entregas' })).toBe('/');
    expect(rutaDeAviso({ enlace: '/admin/ordenes/nueva' })).toBe('/');
    expect(rutaDeAviso(null)).toBe('/');
  });
});

describe('pantallaDePush', () => {
  it('abre el aviso para confirmar la lectura', () => {
    expect(pantallaDePush({ notificacion_id: ID, entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/aviso/${ID}`);
  });
  it('sin id del aviso, abre la OT o la lista', () => {
    expect(pantallaDePush({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBe(`/ot/${ID}`);
    expect(pantallaDePush({ notificacion_id: 'x' })).toBe('/');
  });
});
