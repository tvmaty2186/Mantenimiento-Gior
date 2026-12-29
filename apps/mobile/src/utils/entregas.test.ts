import { describe, expect, it } from 'vitest';
import { firmaValida } from '@gior/shared';
import { devolucionDeAviso, entregaDeAviso, sumarPunto, textoItem } from './entregas';

const ID = '3f1c2a9e-1b2c-4d5e-8f90-123456789abc';

describe('textoItem', () => {
  it('arma cantidad, unidad y nombre', () => {
    expect(textoItem({ nombre: 'Botines', cantidad: 1, unidad: 'par' })).toBe('1 par Botines');
    expect(textoItem({ nombre: 'Cable', cantidad: 2.5, unidad: 'm' })).toBe('2,5 m Cable');
    expect(textoItem({ nombre: 'Guantes', observaciones: 'Los de puño largo', cantidad: 1, unidad: 'par' })).toBe('1 par Guantes (Los de puño largo)');
  });
});

describe('sumarPunto', () => {
  it('lleva los puntos al lienzo de 600 × 200 y arma una firma válida', () => {
    let t = sumarPunto([], 0, 0, 300, 100, true);
    for (let i = 1; i <= 12; i++) t = sumarPunto(t, i * 10, i * 5, 300, 100, false);
    expect(t).toHaveLength(1);
    expect(t[0]![1]).toEqual([20, 10]);
    expect(firmaValida(t)).toBe(true);
  });
  it('un dedo nuevo empieza otro trazo y no repite el mismo punto', () => {
    let t = sumarPunto([], 10, 10, 600, 200, true);
    t = sumarPunto(t, 10, 10, 600, 200, false);
    t = sumarPunto(t, 50, 50, 600, 200, true);
    expect(t).toEqual([[[10, 10]], [[50, 50]]]);
  });
  it('no se sale del lienzo', () => {
    expect(sumarPunto([], 900, -5, 300, 100, true)).toEqual([[[600, 0]]]);
  });
});

describe('entregaDeAviso', () => {
  it('reconoce la entrega por entidad o por enlace', () => {
    expect(entregaDeAviso({ entidad: 'entregas_programadas', entidad_id: ID })).toBe(ID);
    expect(entregaDeAviso({ entidad: 'asignaciones_herramienta', entidad_id: ID, enlace: `/admin/herramientas/${ID}` })).toBe(ID);
    expect(entregaDeAviso({ enlace: `/admin/entregas/${ID}` })).toBe(ID);
  });
  it('si no es de una entrega, nada', () => {
    expect(entregaDeAviso({ entidad: 'ordenes_trabajo', entidad_id: ID })).toBeNull();
    expect(entregaDeAviso({ entidad: 'herramientas', entidad_id: ID, enlace: `/admin/herramientas/${ID}` })).toBeNull();
    expect(entregaDeAviso({ enlace: '/admin/entregas/nueva' })).toBeNull();
    expect(entregaDeAviso(null)).toBeNull();
    // Una devolución usa la misma asignación, pero se firma en otra pantalla (ADR 160).
    const devuelta = { tipo: 'herramienta.devuelta', entidad: 'asignaciones_herramienta', entidad_id: ID };
    expect(entregaDeAviso(devuelta)).toBeNull();
    expect(devolucionDeAviso(devuelta)).toBe(ID);
    expect(devolucionDeAviso({ tipo: 'herramienta.entregada', entidad_id: ID })).toBeNull();
  });
});
