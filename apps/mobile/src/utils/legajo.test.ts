import { describe, expect, it } from 'vitest';
import { erroresLegajo } from './legajo';

const bien = { nombre: 'Tomás', telefono: '11 5555-4444', email: 'tomas@gior.com', nombreUsuario: 'tperez' };

describe('erroresLegajo', () => {
  it('acepta un legajo completo y el mail vacío (entra con su usuario)', () => {
    expect(erroresLegajo(bien)).toEqual({});
    expect(erroresLegajo({ ...bien, email: '', telefono: '' })).toEqual({});
  });
  it('marca nombre, teléfono, mail y usuario mal escritos', () => {
    expect(erroresLegajo({ nombre: ' ', telefono: 'abc', email: 'sin arroba', nombreUsuario: 'a b' })).toEqual({
      nombre: 'Escribí el nombre.',
      telefono: 'Escribí solo números.',
      email: 'Escribí un email válido.',
      nombreUsuario: 'De 3 a 30 letras o números, sin espacios.',
    });
  });
});
