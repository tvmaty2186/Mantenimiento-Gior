import { describe, expect, it } from 'vitest';
import { cuitDeSociedad, sugerenciasLocal } from './locales';

const l = (marca: string | null, localidad: string | null, razonSocial: string | null, cuit: string | null) => ({ marca, localidad, razonSocial, cuit });

describe('sugerencias de locales (ADR 085)', () => {
  it('junta marcas, localidades y sociedades sin repetir', () => {
    const s = sugerenciasLocal([
      l('Kentucky', 'CABA', 'Piandisetta SA', null),
      l('kentucky', 'Luján', 'Piandisetta SA', '30714303178'),
      l('Dandy', 'CABA', null, null),
    ]);
    expect(s.marcas).toEqual(['Dandy', 'Kentucky']);
    expect(s.localidades).toEqual(['CABA', 'Luján']);
    expect(s.sociedades).toEqual([{ razonSocial: 'Piandisetta SA', cuit: '30714303178' }]);
    expect(cuitDeSociedad(s, 'piandisetta sa')).toBe('30714303178');
    expect(cuitDeSociedad(s, 'Otra')).toBeNull();
  });
});
