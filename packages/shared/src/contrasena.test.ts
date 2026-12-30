import { describe, expect, it } from 'vitest';
import { contrasenaFacil, errorContrasena } from './contrasena';

describe('contraseñas fáciles (ADR 185)', () => {
  it.each(['12345678', '123456789', '87654321', '11111111', '12121212', '12341234', 'qwertyuiop', 'password', 'Contraseña1', 'contrasena2026', 'Gerente123!', 'holahola', 'abcdefgh'])(
    'no acepta %s',
    (c) => expect(contrasenaFacil(c)).toBe(true),
  );
  it('no acepta el usuario ni el nombre, aunque lleve números', () => {
    expect(contrasenaFacil('jperez2026', ['jperez', 'Juan', 'Pérez'])).toBe(true);
    expect(contrasenaFacil('Pérez1980', ['jperez', 'Juan', 'Pérez'])).toBe(true);
    expect(contrasenaFacil('tecnico1', ['tecnico1@demo.gior'])).toBe(true);
  });
  it.each(['mate tango rio 7', 'Lluvia-verde-42', 'x7Kp92mQ', 'martillo rojo9'])('acepta %s', (c) => expect(errorContrasena(c, ['jperez', 'Juan', 'Pérez'])).toBeNull());
  it('sigue pidiendo entre 8 y 72 caracteres', () => {
    expect(errorContrasena('abc')).toMatch(/entre 8 y 72/);
    expect(errorContrasena('a1'.repeat(40))).toMatch(/entre 8 y 72/);
  });
});
