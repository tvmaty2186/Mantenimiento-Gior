import { describe, expect, it } from 'vitest';
import { agrupar, alternar, buscar } from '../src/componentes/desplegable/logica';

const opciones = [
  { id: 'a', nombre: 'Refrigeración' },
  { id: 'b', nombre: 'Electricidad' },
  { id: 'c', nombre: 'Gas y calefacción' },
];

describe('desplegable', () => {
  it('busca sin tildes ni mayúsculas y con palabras en cualquier orden', () => {
    expect(buscar(opciones, 'REFRIGERACION').map((o) => o.id)).toEqual(['a']);
    expect(buscar(opciones, 'calefaccion gas').map((o) => o.id)).toEqual(['c']);
    expect(buscar(opciones, '  ')).toHaveLength(3);
    expect(buscar(opciones, 'plomería')).toEqual([]);
  });

  it('sin indicación de sugeridas: un solo grupo sin título', () => {
    expect(agrupar(opciones).map((g) => g.clave)).toEqual([null]);
    expect(agrupar([])).toEqual([]);
  });

  it('separa Sugeridos y Otros, y no muestra grupos vacíos', () => {
    const g = agrupar([
      { id: 'a', nombre: 'Ana', sugerida: true },
      { id: 'b', nombre: 'Beto', sugerida: false, motivos: ['No está de turno'] },
    ]);
    expect(g.map((x) => [x.clave, x.opciones.map((o) => o.id)])).toEqual([['sugeridos', ['a']], ['otros', ['b']]]);
    expect(agrupar([{ id: 'b', nombre: 'Beto', sugerida: false }]).map((x) => x.clave)).toEqual(['otros']);
  });

  it('opción múltiple alterna; opción única reemplaza', () => {
    expect(alternar(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(alternar(['a', 'b'], 'a', true)).toEqual(['b']);
    expect(alternar(['a'], 'b', false)).toEqual(['b']);
    expect(alternar(['a'], 'a', false)).toEqual(['a']);
    expect(alternar(['a'], 'a', false, true)).toEqual([]);
  });
});
