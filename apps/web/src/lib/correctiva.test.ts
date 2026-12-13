import { describe, expect, it } from 'vitest';
import type { DefinicionFormulario } from '@gior/shared';
import { borradorCorrectiva } from './correctiva';

const definicion = {
  version: 1,
  secciones: [
    {
      id: 's1',
      titulo: 'Control',
      campos: [
        { id: 'c_funciona', tipo: 'si_no', etiqueta: 'Funciona', obligatorio: true, config: {} },
        {
          id: 'c_check', tipo: 'checklist', etiqueta: 'Revisión', obligatorio: true,
          config: { permitir_na: true, items: [{ id: 'o_a', texto: 'Burletes' }, { id: 'o_b', texto: 'Condensador' }] },
        },
      ],
    },
  ],
} as unknown as DefinicionFormulario;

const orden = { numero: 3, titulo: 'Cámara', localNombre: 'Palermo' };
const respuesta = (estado: 'enviada' | 'borrador', noConforme: boolean) => ({
  id: 'r', estado, noConforme, camposNoConformes: noConforme ? ['c_check'] : [], valores: { c_funciona: true, c_check: { o_a: 'no_ok', o_b: 'ok' } },
  enviadaEn: null, enviadaPor: null, actualizadoEn: '', version: 1,
});

describe('OT correctiva desde las fallas de un formulario (ADR 073)', () => {
  it('arma título y descripción solo con lo que falló', () => {
    const b = borradorCorrectiva(orden, { nombre: 'Control de cámara', definicion, respuesta: respuesta('enviada', true) as never });
    expect(b?.titulo).toBe('Corregir: Revisión');
    expect(b?.descripcion).toBe('Fallas del formulario "Control de cámara" de la OT-000003 (Cámara, Palermo):\n- Revisión: Burletes: Mal');
  });

  it('no ofrece nada si no hay fallas o la respuesta no se envió', () => {
    expect(borradorCorrectiva(orden, { nombre: 'X', definicion, respuesta: respuesta('enviada', false) as never })).toBeNull();
    expect(borradorCorrectiva(orden, { nombre: 'X', definicion, respuesta: respuesta('borrador', true) as never })).toBeNull();
    expect(borradorCorrectiva(orden, { nombre: 'X', definicion, respuesta: null })).toBeNull();
  });
});
