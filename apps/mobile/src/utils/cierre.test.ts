import { describe, expect, it } from 'vitest';
import { borradorVacio, datosCierre, faltantesCierre, type BorradorCierre } from './cierre';

const firma = [
  [
    [10, 10],
    [20, 20],
    [30, 30],
    [40, 40],
    [50, 50],
    [60, 60],
    [70, 70],
    [80, 80],
    [90, 90],
    [100, 100],
  ],
] as [number, number][][];
const entregados = [{ solicitudItemId: 'i1', descripcion: 'Cinta', unidad: 'u', entregado: 6 }];
const completo = (extra: Partial<BorradorCierre> = {}): BorradorCierre => ({
  ...borradorVacio(),
  nombreLocal: 'Damián',
  firmaLocal: firma,
  firmaTecnico: firma,
  ...extra,
});

describe('cierre de la OT', () => {
  it('vacío pide la firma del local y la del técnico', () => {
    expect(faltantesCierre(borradorVacio(), entregados).map((f) => f.parte)).toEqual(['firmaLocal', 'firmaTecnico']);
  });
  it('sin nadie en el local alcanza con el motivo', () => {
    const b = completo({ sinFirmaLocal: true, nombreLocal: '', firmaLocal: [], motivoSinFirma: 'Cerrado' });
    expect(faltantesCierre(b, entregados)).toEqual([]);
    expect(datosCierre(b, entregados)).toMatchObject({ firma_local: null, motivo_sin_firma: 'Cerrado' });
  });
  it('no conforme pide qué quedó mal', () => {
    expect(faltantesCierre(completo({ conforme: false }), entregados).map((f) => f.parte)).toEqual(['firmaLocal']);
    expect(faltantesCierre(completo({ conforme: false, queQuedoMal: 'Gotea' }), entregados)).toEqual([]);
  });
  it('conforme también manda el comentario de quien firma, si lo escribió (ADR 191)', () => {
    expect(datosCierre(completo({ conforme: true, queQuedoMal: ' Muy prolijo ' }), entregados).firma_local?.comentario).toBe('Muy prolijo');
    expect(datosCierre(completo({ conforme: true, queQuedoMal: '' }), entregados).firma_local?.comentario).toBeNull();
  });
  it('no manda comentarios del trabajo (ADR 193)', () => {
    expect(datosCierre(completo({}), entregados)).not.toHaveProperty('comentario');
  });
  it('materiales: cantidades con coma, a mano y renglones a medias', () => {
    const b = completo({ usados: { i1: '2,5' }, manuales: [{ descripcion: 'Precinto', cantidad: '4', unidad: '' }] });
    expect(faltantesCierre(b, entregados)).toEqual([]);
    expect(datosCierre(b, entregados).materiales).toEqual([
      { solicitud_item_id: 'i1', descripcion: 'Cinta', unidad: 'u', cantidad: 2.5 },
      { descripcion: 'Precinto', unidad: 'u', cantidad: 4 },
    ]);
    expect(faltantesCierre(completo({ manuales: [{ descripcion: 'Precinto', cantidad: '', unidad: 'u' }] }), entregados)[0]?.parte).toBe('materiales');
    expect(faltantesCierre(completo({ usados: { i1: 'mucho' } }), entregados)[0]?.parte).toBe('materiales');
  });
});
