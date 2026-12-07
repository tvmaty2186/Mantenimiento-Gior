import { describe, expect, it } from 'vitest';
import { clasificarErrorActualizacion } from './actualizaciones';

describe('clasificarErrorActualizacion', () => {
  it('canal sin versiones publicadas: al día, sin reportar (issue #1)', () => {
    const e = new Error(
      "Call to function 'ExpoUpdates.checkForUpdateAsync' has been rejected.\n→ Caused by: Failed to check for update: Failed to download remote update: Remote update request not successful: HTTP 400: There are no branches linked to the channel for the current request. Run `eas channel:edit` to add one.",
    );
    expect(clasificarErrorActualizacion(e)).toBe('sin_versiones');
  });
  it('sin internet', () => {
    expect(clasificarErrorActualizacion(new Error('Network request failed'))).toBe('sin_conexion');
  });
  it('lo demás se reporta', () => {
    expect(clasificarErrorActualizacion(new Error('Firma inválida'))).toBe('otro');
  });
});
