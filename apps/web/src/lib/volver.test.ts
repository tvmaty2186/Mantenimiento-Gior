import { describe, expect, it } from 'vitest';
import { conParametros, destinoVolver, rutaCrear, volverSeguro } from './volver';

describe('volver (ADR 058)', () => {
  it('acepta solo rutas internas del panel', () => {
    expect(volverSeguro('/admin/ordenes/nueva')).toBe('/admin/ordenes/nueva');
    expect(volverSeguro('/admin/ordenes/nueva?local=loc-1')).toBe('/admin/ordenes/nueva?local=loc-1');
    expect(volverSeguro('https://otro.sitio')).toBeNull();
    expect(volverSeguro('//otro.sitio/admin')).toBeNull();
    expect(volverSeguro('/admin//otro')).toBeNull();
    expect(volverSeguro('/admin/../ingresar')).toBeNull();
    expect(volverSeguro('/ingresar')).toBeNull();
    expect(volverSeguro(undefined)).toBeNull();
  });
  it('arma rutas con parámetros', () => {
    expect(conParametros('/admin/ordenes/nueva?local=a', { equipoNuevo: 'e1', local: 'b' })).toBe(
      '/admin/ordenes/nueva?local=b&equipoNuevo=e1',
    );
    expect(rutaCrear('/admin/equipos/nuevo', '/admin/ordenes/nueva', { local: 'loc-1' })).toBe(
      '/admin/equipos/nuevo?local=loc-1&volver=%2Fadmin%2Fordenes%2Fnueva',
    );
  });
});

describe('destinoVolver (ADR 084)', () => {
  it('en el inicio no hay botón', () => {
    expect(destinoVolver('/admin')).toBeNull();
    expect(destinoVolver('/local')).toBeNull();
  });
  it('va a la lista de la sección', () => {
    expect(destinoVolver('/admin/ordenes')).toBe('/admin');
    expect(destinoVolver('/admin/ordenes/ot-3/informe')).toBe('/admin/ordenes');
    expect(destinoVolver('/admin/entregas/ent-4?confirmada=1')).toBe('/admin/solicitudes');
    expect(destinoVolver('/local/tickets/tk-5')).toBe('/local');
  });
});
