import { describe, expect, it } from 'vitest';
import { filtrarOpciones } from './opciones';

const lista = [{ id: 'a', texto: 'Pinza amperométrica' }, { id: 'b', texto: 'Pinza universal' }, { id: 'c', texto: 'Sargento' }];

describe('filtrarOpciones', () => {
  it('encuentra sin tildes y en cualquier orden', () => {
    expect(filtrarOpciones(lista, 'amperometrica pin', null).map((o) => o.id)).toEqual(['a']);
    expect(filtrarOpciones(lista, ' ', null)).toHaveLength(3);
  });
  it('la elegida queda a la vista', () => {
    expect(filtrarOpciones(lista, 'universal', 'c').map((o) => o.id)).toEqual(['b', 'c']);
  });
});
