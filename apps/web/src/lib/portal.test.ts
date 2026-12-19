import { describe, expect, it } from 'vitest';
import { crearPermisosEfectivos, type CodigoPermiso, type Alcance } from '@gior/shared';
import { coincideBusqueda, destinoAviso, usaPortalLocal } from './portal';

const con = (lista: Array<[CodigoPermiso, Alcance]>) => crearPermisosEfectivos(lista.map(([permiso, alcance]) => ({ permiso, alcance })));

describe('usaPortalLocal (ADR 068)', () => {
  it('el encargado que solo reporta entra al portal', () => {
    expect(usaPortalLocal(con([['tickets.ver', 'locales_asignados'], ['tickets.crear', 'locales_asignados']]))).toBe(true);
  });
  it('quien gestiona tickets o trabaja OTs sigue en el panel', () => {
    expect(usaPortalLocal(con([['tickets.crear', 'empresa'], ['tickets.gestionar', 'empresa']]))).toBe(false);
    expect(usaPortalLocal(con([['tickets.crear', 'locales_asignados'], ['ordenes.ejecutar', 'propio']]))).toBe(false);
  });
  it('sin permiso para reportar no entra', () => {
    expect(usaPortalLocal(con([['tickets.ver', 'locales_asignados']]))).toBe(false);
  });
});

describe('destinoAviso (ADR 125)', () => {
  it('en el panel lleva solo a pantallas del panel', () => {
    expect(destinoAviso('/admin/tickets/tk-1', false)).toBe('/admin/tickets/tk-1');
    expect(destinoAviso('https://otro.sitio/', false)).toBe('/admin/avisos');
    expect(destinoAviso(null, false)).toBe('/admin/avisos');
  });
  it('en el portal abre el pedido del ticket o de la OT', () => {
    expect(destinoAviso('/admin/tickets/tk-1', true)).toBe('/local/tickets/tk-1');
    expect(destinoAviso('/admin/ordenes/ot-1', true, (id) => (id === 'ot-1' ? 'tk-9' : null))).toBe('/local/tickets/tk-9');
    expect(destinoAviso('/admin/ordenes/ot-2', true, () => null)).toBe('/local');
    expect(destinoAviso('/admin/stock', true)).toBe('/local');
    expect(destinoAviso('//malo', true)).toBe('/local/avisos');
  });
});

describe('coincideBusqueda (ADR 125)', () => {
  it('busca por todas las palabras, sin tildes ni mayúsculas', () => {
    expect(coincideBusqueda(['Freidora no calienta', 'TK-000012', 'Palermo'], 'freidora palermo')).toBe(true);
    expect(coincideBusqueda(['Cámara de frío', null], 'camara')).toBe(true);
    expect(coincideBusqueda(['Puerta'], 'freidora')).toBe(false);
    expect(coincideBusqueda(['Puerta'], '  ')).toBe(true);
  });
});
