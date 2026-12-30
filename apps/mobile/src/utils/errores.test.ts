import { describe, expect, it } from 'vitest';
import { ErrorServidor, errorServidor, esPasajero, mensajeError } from './errores';

describe('mensajeError', () => {
  it('traduce los errores de red y de credenciales', () => {
    expect(mensajeError(new Error('TypeError: Network request failed'))).toMatch(/señal/);
    expect(mensajeError(new Error('Invalid login credentials'))).toMatch(/incorrectos/);
  });
  it('deja pasar los mensajes de la base', () => {
    expect(mensajeError(new Error('Completá y enviá los formularios de la OT antes de finalizarla.'))).toMatch(/^Completá/);
  });
});

describe('esPasajero (ADR 177)', () => {
  it.each([
    ['sin señal', new Error('Network request failed')],
    ['servidor caído sin código', errorServidor({ message: '<html>502 Bad Gateway</html>' })],
    ['respuesta vacía', errorServidor({ message: '' })],
    ['almacenamiento caído', errorServidor({ message: 'algo', status: 503 })],
    ['demasiados pedidos', errorServidor({ message: 'algo', statusCode: '429' })],
    ['sesión vencida', errorServidor({ message: 'JWT expired', code: 'PGRST303' })],
    ['base sin lugar', errorServidor({ message: 'remaining connection slots are reserved', code: '53300' })],
    ['consulta cortada', errorServidor({ message: 'canceling statement', code: '57014' })],
  ])('%s: se vuelve a mandar', (_, e) => expect(esPasajero(e)).toBe(true));

  it.each([
    ['regla de la base', errorServidor({ message: 'La OT está cancelada.', code: 'P0001' })],
    ['sin permiso', errorServidor({ message: 'No podés.', code: '42501' }, 403)],
    ['error de una operación', errorServidor({ message: 'division by zero', code: '22012' }, 500)],
    ['archivo no permitido', new Error('Ese archivo no se puede subir.')],
    ['almacenamiento sin permiso', errorServidor({ message: 'new row violates row-level security policy', status: 403 })],
  ])('%s: no se insiste', (_, e) => expect(esPasajero(e)).toBe(false));

  it('el técnico no ve el texto del servidor en inglés', () => {
    expect(mensajeError(new ErrorServidor('Internal Server Error', null, 500))).toMatch(/no respondió/);
  });
});
