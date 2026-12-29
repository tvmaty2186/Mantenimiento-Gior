import { describe, expect, it } from 'vitest';
import { ordenarDocumentos, vencimientoDocumento, type DocumentoVehiculo } from './documentos';

const doc = (categoria: DocumentoVehiculo['categoria'], archivos = 3): DocumentoVehiculo => ({
  id: categoria, nombre: categoria, categoria, numero: null, venceEn: null, avisoDias: 30, enlace: null,
  archivos: Array.from({ length: archivos }, (_, n) => ({ id: `${categoria}-${n}`, nombre: `${n}.jpg`, esFoto: true })),
});

describe('papeles del vehículo (ADR 174)', () => {
  it('primero la cédula y el seguro; de la cédula, frente y dorso', () => {
    const r = ordenarDocumentos([doc('manual'), doc('seguro'), doc('cedula_verde')]);
    expect(r.map((d) => d.categoria)).toEqual(['cedula_verde', 'seguro', 'manual']);
    expect(r.map((d) => d.archivos.map((a) => a.id))).toEqual([['cedula_verde-0', 'cedula_verde-1'], ['seguro-0'], ['manual-0']]);
  });
  it('dice cuándo vence o venció', () => {
    const v = (venceEn: string | null) => vencimientoDocumento({ venceEn, avisoDias: 30 }, '2026-12-29');
    expect(v(null).texto).toBeNull();
    expect(v('2026-12-28')).toEqual({ tono: 'peligro', texto: 'venció el 28/12/2026' });
    expect(v('2026-12-29')).toEqual({ tono: 'alerta', texto: 'vence el 29/12/2026' });
    expect(v('2027-06-01').tono).toBe('exito');
  });
});
