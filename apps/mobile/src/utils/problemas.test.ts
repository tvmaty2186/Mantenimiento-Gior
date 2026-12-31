import { describe, expect, it } from 'vitest';
import { HACE_FALTA } from '@gior/shared';
import { ESTADO_PROBLEMA, OPCIONES_HACE_FALTA, estadoProblema, faltaEnProblema } from './problemas';

describe('reportar un problema (ADR 202)', () => {
  it('ofrece todo lo que acepta la base, con palabras', () => {
    expect(OPCIONES_HACE_FALTA.map((o) => o.id)).toEqual([...HACE_FALTA]);
    expect(OPCIONES_HACE_FALTA.every((o) => o.texto && !o.texto.includes('_'))).toBe(true);
  });
  it('dice qué falta; con la OT no hace falta elegir el local', () => {
    expect(Object.keys(faltaEnProblema({ localId: null, otId: null, descripcion: ' ', haceFalta: null }))).toEqual(['local', 'descripcion', 'haceFalta']);
    expect(faltaEnProblema({ localId: null, otId: 'o', descripcion: 'Pierde gas', haceFalta: 'proveedor' })).toEqual({});
  });
  it('un estado que no conoce no rompe', () => {
    expect(Object.keys(ESTADO_PROBLEMA)).toHaveLength(7);
    expect(estadoProblema({ estado: 'otro' })).toEqual({ tono: 'neutro', texto: 'otro' });
  });
});
