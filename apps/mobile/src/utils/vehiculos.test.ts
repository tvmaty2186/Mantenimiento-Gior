import { describe, expect, it } from 'vitest';
import { leerMiVehiculo, type MultaVehiculo } from '@gior/shared';
import { paraTomar, revisarControl, textoMulta } from './vehiculos';

const TODO = { limpieza: true, combustible: false, aceite: true, agua: true, ruedas: true };

describe('recibir un vehículo (ADR 156)', () => {
  it('pide los cinco puntos y los kilómetros', () => {
    expect(revisarControl({ limpieza: true }, '', 99512)).toEqual({ errores: { control: 'Marcá bien o mal en cada punto.', km: 'Escribí los kilómetros que marca el tablero.' } });
    expect(revisarControl(TODO, '99.640', 99512)).toEqual({ control: TODO, kilometros: 99640 });
  });
  it('los kilómetros no pueden bajar', () => {
    expect(revisarControl(TODO, '99.500', 99512)).toEqual({ errores: { km: 'La última vez tenía 99.512. Revisá el número.' } });
    expect(revisarControl(TODO, '10', null)).toEqual({ control: TODO, kilometros: 10 });
  });
});

it('la multa dice cuándo fue y cuánto es', () => {
  const m = { fecha: '2026-12-12', hora: '10:32:00', motivo: 'Exceso de velocidad', lugar: null, importe: 185000, venceEl: '2027-01-15' } as MultaVehiculo;
  expect(textoMulta(m)).toEqual({ cuando: 'Es del 12/12/2026 a las 10:32, cuando lo llevabas vos.', detalle: 'Exceso de velocidad · $ 185.000 · vence el 15/01/2027' });
});

it('para tomar: los libres primero y sin el que ya lleva', () => {
  const v = (id: string, tiene: string | null) => ({ id, nombre: id, patente: null, modelo: null, lo_tiene: tiene, lo_tiene_id: tiene, kilometros: 1 });
  const d = leerMiVehiculo({ puede: true, actual: { vehiculo_id: 'a', desde: '2026-12-24T12:00:00Z', entregando: null }, vehiculos: [v('a', 'yo'), v('b', 'Eva'), v('c', null)] });
  expect(paraTomar(d).map((x) => x.id)).toEqual(['c', 'b']);
});
