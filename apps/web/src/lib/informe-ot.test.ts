import { describe, expect, it } from 'vitest';
import type { DefinicionFormulario } from '@gior/shared';
import { archivosSueltos } from './informe-ot';

const definicion = {
  secciones: [{ id: 's', titulo: 'S', campos: [{ id: 'fotos', tipo: 'imagen', etiqueta: 'Fotos' }, { id: 'firma', tipo: 'firma', etiqueta: 'Firma' }] }],
} as unknown as DefinicionFormulario;

describe('archivosSueltos (ADR 158)', () => {
  it('deja afuera lo que ya se ve en las respuestas y las firmas que se rehicieron', () => {
    const archivos = [
      { id: 'a', nombre: 'foto-1.jpg' }, { id: 'b', nombre: 'foto-2.jpg' }, { id: 'c', nombre: 'firma-111.png' },
      { id: 'd', nombre: 'firma-222.png' }, { id: 'e', nombre: 'Presupuesto.pdf' },
    ];
    const respuesta = { valores: { fotos: [{ adjunto_id: 'a', nombre: 'foto-1.jpg' }], firma: { adjunto_id: 'd', nombre: 'firma-222.png' } } };
    expect(archivosSueltos(archivos, [{ definicion, respuesta }]).map((x) => x.id)).toEqual(['b', 'e']);
    expect(archivosSueltos(archivos, [{ definicion, respuesta: null }]).map((x) => x.id)).toEqual(['a', 'b', 'e']);
  });
});
