import { describe, expect, it } from 'vitest';
import { AFECTA_VENTA, DESDE_CUANDO, FUNCIONA, HORARIO_ACCESO, PELIGROS, SINTOMAS } from '@gior/shared';
import { CONSEJO_PELIGRO, TEXTO_AFECTA, TEXTO_DESDE, TEXTO_FUNCIONA, TEXTO_HORARIO, TEXTO_PELIGRO, TEXTO_SINTOMA } from './reporte';

describe('textos del reporte guiado', () => {
  it('cada opción tiene su texto (no queda el código a la vista)', () => {
    const pares: Array<[readonly string[], Record<string, string>]> = [
      [SINTOMAS, TEXTO_SINTOMA], [PELIGROS, TEXTO_PELIGRO], [PELIGROS, CONSEJO_PELIGRO], [FUNCIONA, TEXTO_FUNCIONA],
      [AFECTA_VENTA, TEXTO_AFECTA], [DESDE_CUANDO, TEXTO_DESDE], [HORARIO_ACCESO, TEXTO_HORARIO],
    ];
    for (const [valores, textos] of pares) for (const v of valores) expect(textos[v]).not.toBe(v);
  });
});
