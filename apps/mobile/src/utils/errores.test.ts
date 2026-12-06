import { describe, expect, it } from 'vitest';
import { mensajeError } from './errores';

describe('mensajeError', () => {
  it('traduce los errores de red y de credenciales', () => {
    expect(mensajeError(new Error('TypeError: Network request failed'))).toMatch(/señal/);
    expect(mensajeError(new Error('Invalid login credentials'))).toMatch(/incorrectos/);
  });
  it('deja pasar los mensajes de la base', () => {
    expect(mensajeError(new Error('Completá y enviá los formularios de la OT antes de finalizarla.'))).toMatch(/^Completá/);
  });
});
