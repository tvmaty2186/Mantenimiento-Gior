import { describe, expect, it } from 'vitest';
import { filtrarLocales, localesParaElegir, localesPorCercania, metros } from './visitas';
import { visitaConCola, type ItemCola } from './cola';

const locales = [
  { id: 'b', nombre: 'Belgrano', direccion: 'Av. Cabildo 2200', lat: -34.5627, lng: -58.4565 },
  { id: 'c', nombre: 'Caballito', direccion: null, lat: null, lng: null },
  { id: 'p', nombre: 'Palermo', direccion: 'Honduras 4800', lat: -34.5885, lng: -58.4305 },
];

describe('llegué a un local (ADR 094)', () => {
  it('ordena de más cerca a más lejos y deja al final los locales sin ubicación', () => {
    const r = localesPorCercania(locales, -34.5887, -58.4305);
    expect(r.map((l) => l.id)).toEqual(['p', 'b', 'c']);
    expect(r[0]?.distanciaM).toBe(22);
    expect(r[2]?.distanciaM).toBeNull();
  });

  it('busca por nombre o dirección sin importar tildes', () => {
    expect(filtrarLocales(locales, 'cabíldo').map((l) => l.id)).toEqual(['b']);
    expect(filtrarLocales(locales, '  ').length).toBe(3);
  });

  it('muestra metros o kilómetros', () => {
    expect(metros(250)).toBe('250 m');
    expect(metros(3400)).toBe('3,4 km');
  });

  it('la visita abierta suma lo marcado sin señal', () => {
    const pos = { lat: 0, lng: 0, precisionM: null, simulada: false };
    const llegada: ItemCola = { id: '1', hora: '2026-12-15T10:00:00Z', tipo: 'visita', marca: 'llegada', localId: 'p', localNombre: 'Palermo', posicion: pos };
    const salida: ItemCola = { ...llegada, id: '2', marca: 'salida' };
    expect(visitaConCola(null, [llegada])).toEqual({ localId: 'p', localNombre: 'Palermo', desde: '2026-12-15T10:00:00Z' });
    expect(visitaConCola({ localId: 'p', localNombre: 'Palermo', desde: 'x' }, [salida])).toBeNull();
    expect(visitaConCola(null, [{ ...llegada, rechazo: 'No' }])).toBeNull();
  });
});

describe('localesParaElegir (ADR 189)', () => {
  const l = (id: string, nombre: string) => ({ id, nombre, direccion: null, lat: null, lng: null });
  const todos = [l('a', 'Alcorta'), l('b', 'Belgrano'), l('c', 'Caballito'), l('p', 'Palermo'), l('r', 'Recoleta')];

  it('sin buscar, muestra primero y solos los locales a cargo, por nombre', () => {
    const r = localesParaElegir(todos, new Set(['r', 'p']), '');
    expect(r.sonAsignados).toBe(true);
    expect(r.lista.map((x) => x.nombre)).toEqual(['Palermo', 'Recoleta']);
  });
  it('sin locales a cargo, los primeros por nombre', () => {
    const r = localesParaElegir(todos, new Set(), '', 3);
    expect(r.sonAsignados).toBe(false);
    expect(r.lista.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('al buscar, busca en todos los locales, también los que no tiene a cargo', () => {
    const r = localesParaElegir(todos, new Set(['p']), 'cabal');
    expect(r.sonAsignados).toBe(false);
    expect(r.lista.map((x) => x.id)).toEqual(['c']);
  });
});
