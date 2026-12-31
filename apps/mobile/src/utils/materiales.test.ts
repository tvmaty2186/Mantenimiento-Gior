import { describe, expect, it } from 'vitest';
import { codigoSolicitud, progresoRenglon, textoRenglon, diaConAnio, estadoReposicion, hoyArgentina, intentoDePedido, prepararRenglones, sumarPlazo, urlComoLlegar } from './materiales';

describe('pedido de materiales', () => {
  it('arma los renglones: artículo del catálogo o texto libre', () => {
    const r = prepararRenglones([
      { articuloId: 'a1', descripcion: 'Guantes', observaciones: ' Los de puño largo ', cantidad: '2' },
      { articuloId: null, descripcion: ' Cinta aisladora ', observaciones: '', cantidad: '1,5' },
      { articuloId: null, descripcion: '', observaciones: '', cantidad: '' },
      { articuloId: null, descripcion: 'Cemento', observaciones: '', cantidad: '2', unidad: 'kg' },
    ]);
    expect(r).toEqual({
      ok: true,
      items: [
        { articulo_id: 'a1', descripcion: null, observaciones: 'Los de puño largo', cantidad: 2, unidad: null, talle: null },
        { articulo_id: null, descripcion: 'Cinta aisladora', observaciones: null, cantidad: 1.5, unidad: 'u', talle: null },
        { articulo_id: null, descripcion: 'Cemento', observaciones: null, cantidad: 2, unidad: 'kg', talle: null },
      ],
    });
  });
  it('pide algo y una cantidad válida', () => {
    expect(prepararRenglones([{ articuloId: null, descripcion: '', observaciones: '', cantidad: '' }]).ok).toBe(false);
    expect(prepararRenglones([{ articuloId: null, descripcion: '', observaciones: '', cantidad: '3' }]).ok).toBe(false);
    expect(prepararRenglones([{ articuloId: 'a1', descripcion: '', observaciones: '', cantidad: '0' }]).ok).toBe(false);
  });
  it('código como en el panel', () => {
    expect(codigoSolicitud(42)).toBe('SOL-000042');
  });
});

describe('cómo llegar', () => {
  it('usa las coordenadas del local o su dirección', () => {
    expect(urlComoLlegar({ lat: -34.58, lng: -58.43, direccion: 'x' })).toBe('https://www.google.com/maps/dir/?api=1&destination=-34.58,-58.43');
    expect(urlComoLlegar({ lat: null, lng: null, direccion: 'Honduras 4800, CABA' })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Honduras%204800%2C%20CABA',
    );
    expect(urlComoLlegar({ lat: null, lng: null, direccion: ' ' })).toBeNull();
  });
});

describe('reposición de ropa y EPP', () => {
  it('marca lo vencido y lo que vence en los próximos 15 días', () => {
    expect(estadoReposicion(null, '2026-12-13')).toBeNull();
    expect(estadoReposicion('2026-12-13', '2026-12-13')).toBe('vencido');
    expect(estadoReposicion('2026-12-28', '2026-12-13')).toBe('pronto');
    expect(estadoReposicion('2026-12-29', '2026-12-13')).toBeNull();
  });
  it('usa la fecha argentina y la muestra con año', () => {
    expect(hoyArgentina(new Date('2026-12-14T01:00:00Z'))).toBe('2026-12-13');
    expect(diaConAnio('2027-06-01')).toBe('01/06/2027');
  });
});

describe('lo entregado de cada renglón (ADR 129)', () => {
  const r = { descripcion: 'Cinta aisladora', unidad: 'u', cantidad: 10, entregada: 0, enCamino: 0 };
  it('no dice nada si todavía no salió nada o ya le dieron todo', () => {
    expect(progresoRenglon(r)).toBeNull();
    expect(progresoRenglon({ ...r, entregada: 10 })).toBeNull();
  });
  it('cuenta lo que le dieron, lo que tiene para retirar y lo que falta', () => {
    expect(progresoRenglon({ ...r, entregada: 4, enCamino: 2 })).toBe('Te dieron 4 · Para retirar 2 · Falta 4');
    expect(progresoRenglon({ ...r, entregada: 4.5 })).toBe('Te dieron 4,5 · Falta 5,5');
    expect(textoRenglon(r)).toBe('10 u · Cinta aisladora');
  });

  it('enviar de nuevo lo mismo repite el número del pedido; si se cambia algo, es otro (ADR 192)', () => {
    let n = 0;
    const id = () => `op${++n}`;
    const uno = intentoDePedido(null, { items: ['Cemento'], urgente: false }, id);
    expect(intentoDePedido(uno, { items: ['Cemento'], urgente: false }, id).operacion).toBe('op1');
    expect(intentoDePedido(uno, { items: ['Cemento'], urgente: true }, id).operacion).toBe('op2');
  });
});

describe('pedir más días (ADR 195)', () => {
  it('suma desde el día que vencía; si ya venció, desde hoy; con el día de Argentina', () => {
    const ahora = new Date('2026-12-31T15:00:00Z');
    expect(sumarPlazo('2027-01-02T20:00:00Z', 3, ahora)).toBe('2027-01-05');
    expect(sumarPlazo('2026-12-20T20:00:00Z', 1, ahora)).toBe('2027-01-01');
    // 23:30 del 2 en Argentina ya es el 3 en UTC.
    expect(sumarPlazo('2027-01-03T02:30:00Z', 1, ahora)).toBe('2027-01-03');
  });
});
