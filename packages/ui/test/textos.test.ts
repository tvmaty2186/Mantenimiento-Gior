import { describe, expect, it } from 'vitest';
import { LIMITES, textos } from '../src/textos/es-AR';
import { ETIQUETA_ALCANCE, PERMISOS, CODIGOS_PERMISO } from '@gior/shared';

describe('presupuesto de largo de textos (doc 11 §4.3)', () => {
  for (const [grupo, entradas] of Object.entries(textos)) {
    const limite = LIMITES[grupo as keyof typeof LIMITES];
    it(`${grupo}: ninguno supera ${limite} caracteres`, () => {
      for (const [clave, texto] of Object.entries(entradas)) {
        expect(texto.length, `${grupo}.${clave} = "${texto}"`).toBeLessThanOrEqual(limite);
      }
    });
  }

  it('los textos no usan MAYÚSCULAS sostenidas (salvo siglas como CUIT)', () => {
    const SIGLAS = /\bCUIT\b/g;
    for (const entradas of Object.values(textos)) {
      for (const texto of Object.values(entradas)) expect(texto.replace(SIGLAS, '')).not.toMatch(/\b[A-ZÁÉÍÓÚÑ]{4,}\b/);
    }
  });

  it('las etiquetas de alcance entran en una etiqueta', () => {
    for (const etiqueta of Object.values(ETIQUETA_ALCANCE)) expect(etiqueta.length).toBeLessThanOrEqual(LIMITES.etiquetas);
  });

  it('las descripciones de permisos entran como etiqueta', () => {
    for (const c of CODIGOS_PERMISO) expect(PERMISOS[c].descripcion.length).toBeLessThanOrEqual(40);
  });
});
