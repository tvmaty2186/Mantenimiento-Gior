import { describe, expect, it } from 'vitest';
import { enlaceWhatsapp, formatearCuil, generarNombreUsuario, telefonoWhatsapp } from './legajo';

describe('legajo (ADR 093)', () => {
  it('arma el nombre de usuario con la inicial y el apellido', () => {
    expect(generarNombreUsuario('María', 'Gómez')).toBe('mgomez');
    expect(generarNombreUsuario('Ana Administradora', '')).toBe('aadministradora');
    expect(generarNombreUsuario('Juan', 'De la Peña', (u) => u === 'jdelapena')).toBe('jdelapena2');
    expect(generarNombreUsuario('', '')).toBe('usuario');
  });
  it('ordena CUIL y teléfono', () => {
    expect(formatearCuil('20301234569')).toBe('20-30123456-9');
    expect(telefonoWhatsapp('011 15-5555-0000')).toBe('5491155550000');
    expect(telefonoWhatsapp('+54 9 11 5555 0000')).toBe('5491155550000');
    expect(enlaceWhatsapp('1155550000', 'Hola a todos')).toBe('https://wa.me/5491155550000?text=Hola%20a%20todos');
  });
});
