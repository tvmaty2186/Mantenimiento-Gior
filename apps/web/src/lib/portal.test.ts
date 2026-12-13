import { describe, expect, it } from 'vitest';
import { crearPermisosEfectivos, type CodigoPermiso, type Alcance } from '@gior/shared';
import { usaPortalLocal } from './portal';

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
