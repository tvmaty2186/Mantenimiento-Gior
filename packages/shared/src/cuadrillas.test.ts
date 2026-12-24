import { describe, expect, it } from 'vitest';
import { COLORES_CUADRILLA, colorCuadrilla, companerosSinElegir, cuadrillaDe, leerCuadrillas, leerMiCuadrilla, nombresJuntos } from './cuadrillas';

const int = (id: string, estado = 'confirmado', hasta: string | null = null) => ({ id: `i-${id}`, usuario_id: id, nombre: id, estado, desde: 'x', hasta, gestionable: true });
const dia = leerCuadrillas({
  fecha: '2026-12-24',
  cuadrillas: [
    { id: 'c1', numero: 1, terminada_en: 'x', integrantes: [int('Juan', 'confirmado', 'y')] },
    { id: 'c2', numero: 2, terminada_en: null, integrantes: [int('Juan', 'invitado'), int('Ana')] },
    { id: 'c3', numero: 3, terminada_en: null, integrantes: [int('Juan'), int('Pedro'), int('Luis', 'confirmado', 'y')] },
  ],
  sueltos: [{ id: 'Eva', nombre: 'Eva' }],
});

describe('cuadrillas (ADR 154)', () => {
  it('encuentra la cuadrilla de cada uno: la confirmada primero, nunca una terminada', () => {
    expect(cuadrillaDe(dia, 'Juan')!.cuadrilla.numero).toBe(3);
    expect(cuadrillaDe(dia, 'Ana')!.cuadrilla.numero).toBe(2);
    expect(cuadrillaDe(dia, 'Luis')).toBeNull();
    expect(cuadrillaDe(dia, 'Eva')).toBeNull();
  });
  it('compañeros para sumar a la OT', () => {
    expect(companerosSinElegir(dia, ['Juan'])).toEqual([{ id: 'Pedro', nombre: 'Pedro', con: 'Juan' }]);
    expect(companerosSinElegir(dia, ['Juan', 'Pedro'])).toEqual([]);
    expect(companerosSinElegir(dia, ['Eva'])).toEqual([]);
  });
  it('nombres y colores', () => {
    expect(nombresJuntos([])).toBe('');
    expect(nombresJuntos(['Pedro', 'Juan', 'Ana'])).toBe('Pedro, Juan y Ana');
    expect(colorCuadrilla(1)).toBe(COLORES_CUADRILLA[0]);
    expect(colorCuadrilla(COLORES_CUADRILLA.length + 1)).toBe(COLORES_CUADRILLA[0]);
  });
  it('lee lo de la app', () => {
    const m = leerMiCuadrilla({ puede: true, cuadrillas: [{ integrante_id: 'i', estado: 'espera', numero: 2, integrantes: [] }], companeros: [{ id: 'a', nombre: 'A', cuadrilla: null }] });
    expect(m.cuadrillas[0]).toMatchObject({ integranteId: 'i', estado: 'espera', numero: 2 });
    expect(m.companeros[0]!.cuadrilla).toBeNull();
    expect(leerMiCuadrilla(null).puede).toBe(false);
  });
});
