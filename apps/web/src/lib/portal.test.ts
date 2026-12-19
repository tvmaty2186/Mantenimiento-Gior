import { describe, expect, it } from 'vitest';
import { crearPermisosEfectivos, type CodigoPermiso, type Alcance } from '@gior/shared';
import { cantidad, coincideBusqueda, destinoAviso, localDelPortal, rutaDelPortal, usaPortalLocal, usaSoloApp } from './portal';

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

describe('local del portal (ADR 128)', () => {
  const locales = [
    { id: 'p', nombre: 'Palermo', activo: true },
    { id: 'b', nombre: 'Belgrano', activo: true },
    { id: 'x', nombre: 'Almagro', activo: false },
  ];
  it('usa el elegido si sigue siendo suyo y activo', () => {
    expect(localDelPortal(locales, 'p')?.id).toBe('p');
  });
  it('si no eligió o ya no es suyo, el primero activo por nombre', () => {
    expect(localDelPortal(locales, undefined)?.id).toBe('b');
    expect(localDelPortal(locales, 'otro')?.id).toBe('b');
    expect(localDelPortal(locales, 'x')?.id).toBe('b');
  });
  it('sin locales, ninguno', () => {
    expect(localDelPortal([], 'p')).toBeNull();
  });
});

describe('cantidad (ADR 128)', () => {
  it('elige singular o plural y pone el número', () => {
    expect(cantidad(1, '1 abierto', '{n} abiertos')).toBe('1 abierto');
    expect(cantidad(3, '1 abierto', '{n} abiertos')).toBe('3 abiertos');
    expect(cantidad(0, '1 abierto', '{n} abiertos')).toBe('0 abiertos');
  });
});

describe('rutaDelPortal (ADR 134)', () => {
  it('lleva al encargado a la misma pantalla del portal si existe', () => {
    expect(rutaDelPortal('/admin/tickets/tk-1')).toBe('/local/tickets/tk-1');
    expect(rutaDelPortal('/admin/avisos')).toBe('/local/avisos');
    expect(rutaDelPortal('/admin/avisos/configurar')).toBe('/local/avisos/configurar');
    expect(rutaDelPortal('/admin/mi-legajo')).toBe('/local/mi-legajo');
    expect(rutaDelPortal('/admin/tickets/nuevo')).toBe('/local/nuevo');
  });
  it('si no, al inicio del portal', () => {
    expect(rutaDelPortal('/admin')).toBe('/local');
    expect(rutaDelPortal('/admin/usuarios')).toBe('/local');
    expect(rutaDelPortal('/admin/tickets')).toBe('/local');
    expect(rutaDelPortal(null)).toBe('/local');
  });
});

describe('usaSoloApp (ADR 136)', () => {
  it('el técnico (ejecuta y ve solo lo suyo) trabaja desde la app', () => {
    expect(usaSoloApp(con([['ordenes.ver', 'propio'], ['ordenes.ejecutar', 'propio'], ['solicitudes.crear', 'propio']]))).toBe(true);
  });
  it('el supervisor regional, el coordinador, el administrador y el encargado siguen en la web', () => {
    expect(usaSoloApp(con([['ordenes.ver', 'locales_asignados'], ['ordenes.ejecutar', 'locales_asignados'], ['recorridas.iniciar', 'locales_asignados']]))).toBe(false);
    expect(usaSoloApp(con([['ordenes.ver', 'empresa'], ['ordenes.ejecutar', 'propio'], ['ordenes.crear', 'empresa'], ['tickets.gestionar', 'empresa']]))).toBe(false);
    expect(usaSoloApp(con([['ordenes.ejecutar', 'propio'], ['roles.administrar', 'empresa']]))).toBe(false);
    expect(usaSoloApp(con([['tickets.crear', 'locales_asignados'], ['tickets.ver', 'locales_asignados']]))).toBe(false);
  });
});
