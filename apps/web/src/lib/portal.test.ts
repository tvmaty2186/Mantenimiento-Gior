import { describe, expect, it } from 'vitest';
import { crearPermisosEfectivos, type CodigoPermiso, type Alcance } from '@gior/shared';
import { rutaEnPortal, usaPortalLocal } from './portal';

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

describe('rutaEnPortal (ADR 110)', () => {
  it('los tickets y las OT del aviso se abren en el portal', () => {
    expect(rutaEnPortal('/admin/tickets/tk-1')).toBe('/local/tickets/tk-1');
    expect(rutaEnPortal('/admin/ordenes/0a1b-2c3d')).toBe('/local/ordenes/0a1b-2c3d');
    expect(rutaEnPortal('/admin/ordenes/ot-9?x=1')).toBe('/local/ordenes/ot-9');
  });
  it('lo demás queda igual', () => {
    expect(rutaEnPortal('/admin/avisos')).toBe('/admin/avisos');
    expect(rutaEnPortal('/admin/tickets/nuevo')).toBe('/admin/tickets/nuevo');
    expect(rutaEnPortal('/admin/entregas/e-1')).toBe('/admin/entregas/e-1');
  });
});
