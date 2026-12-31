import { describe, expect, it } from 'vitest';
import { coincideTexto, sinTildes } from './buscar';

describe('buscar sin tildes (ADR 199)', () => {
  it('encuentra con o sin tilde, de los dos lados', () => {
    expect(coincideTexto('Térmica tetrapolar', 'termica')).toBe(true);
    expect(coincideTexto('Termica tetrapolar', 'TÉRMICA')).toBe(true);
    expect(coincideTexto('Caño de 1/2', 'cano')).toBe(true);
    expect(coincideTexto('Te\u0301rmica', 'térmica')).toBe(true);
  });
  it('las palabras valen en cualquier orden, aunque haya otras en el medio', () => {
    expect(coincideTexto('Térmica 4x25 A tetrapolar', 'termica tetrapolar')).toBe(true);
    expect(coincideTexto('Térmica 4x25 A tetrapolar', 'tetrapolar termica')).toBe(true);
    expect(coincideTexto('Térmica bipolar', 'termica tetrapolar')).toBe(false);
  });
  it('busca en varios textos y sin nada escrito deja todo', () => {
    expect(coincideTexto(['ART-01', null, 'Cámara'], 'camara art')).toBe(true);
    expect(coincideTexto(null, '  ')).toBe(true);
    expect(coincideTexto(null, 'algo')).toBe(false);
  });
  it('sinTildes', () => expect(sinTildes(' Refrigeración ')).toBe('refrigeracion'));
});
