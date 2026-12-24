import { describe, expect, it } from 'vitest';
import { faltaEvento, itemsMal, leerEstadoVehiculos, leerKilometros, leerMiVehiculo, miles, quienLoTiene, textoRegla } from './vehiculos';

describe('vehículos (ADR 156)', () => {
  it('kilómetros como se escriben acá', () => {
    expect([miles(99640), miles(1000000), miles(500)]).toEqual(['99.640', '1.000.000', '500']);
    expect(['99.640', '99640', ' 500 ', '0'].map(leerKilometros)).toEqual([99640, 99640, 500, 0]);
    expect(['', '99,6', '9.96', 'mil', '9999999'].map(leerKilometros)).toEqual([null, null, null, null, null]);
  });

  it('lo que falta para un evento', () => {
    const e = (venceKm: number | null, venceEl: string | null = null) => ({ venceKm, venceEl });
    expect(faltaEvento(e(100000), 99640, '2026-12-24')).toEqual({ texto: 'Faltan 360 km', pasado: false });
    expect(faltaEvento(e(100000), 100200, '2026-12-24')).toEqual({ texto: 'Se pasó 200 km', pasado: true });
    expect(faltaEvento(e(100000), null, '2026-12-24').texto).toBe('A los 100.000 km');
    expect(faltaEvento(e(null, '2026-12-26'), null, '2026-12-24').texto).toBe('Para el 26/12/2026');
    expect(faltaEvento(e(null, '2026-12-24'), null, '2026-12-24').texto).toBe('Para hoy');
    expect(faltaEvento(e(null, '2026-12-20'), null, '2026-12-24')).toEqual({ texto: 'Era para el 20/12/2026', pasado: true });
    expect(faltaEvento(e(null), 5, '2026-12-24').texto).toBe('');
  });

  it('cómo se lee una regla', () => {
    expect(textoRegla({ tipo: 'cada_km', valor: 10000, avisoAntes: 500 })).toBe('Cada 10.000 km · avisa 500 km antes');
    expect(textoRegla({ tipo: 'a_km', valor: 100000, avisoAntes: 0 })).toBe('Al llegar a 100.000 km');
    expect(textoRegla({ tipo: 'cada_meses', valor: 12, avisoAntes: 15 })).toBe('Cada 12 meses · avisa 15 días antes');
    expect(textoRegla({ tipo: 'cada_meses', valor: 1, avisoAntes: 1 })).toBe('Todos los meses · avisa 1 día antes');
  });

  it('lee el estado y el control', () => {
    const ultima = { id: 'e', vehiculo_id: 'k', usuario_id: 'u', quien: 'Luis', estado: 'vigente', kilometros: 99640, control: { limpieza: true, combustible: false, aceite: true, agua: true, ruedas: false } };
    const [v] = leerEstadoVehiculos([{ id: 'k', nombre: 'Kangoo 1', activo: true, version: 2, kilometros: 99640, ultima, eventos: [{ id: 'x', titulo: 'Lavar', toca: true }], multas_sin_pagar: 1 }]);
    expect(quienLoTiene(v!)?.quien).toBe('Luis');
    expect(itemsMal(v!.ultima!.control!)).toEqual(['combustible', 'ruedas']);
    expect(v!.eventos[0]!.toca).toBe(true);
    expect(quienLoTiene({ ultima: { ...v!.ultima!, estado: 'terminada' } })).toBeNull();
  });

  it('lee lo del técnico', () => {
    expect(leerMiVehiculo({ puede: false })).toMatchObject({ puede: false, actual: null, vehiculos: [], recibir: [] });
    const m = leerMiVehiculo({
      puede: true, actual: { vehiculo_id: 'k', desde: '2026-12-24T11:00:00Z', entregando: { id: 'p', a: 'Luis' } },
      vehiculos: [{ id: 'k', nombre: 'Kangoo 1', kilometros: 99640, lo_tiene: 'Juan', lo_tiene_id: 'j' }],
      contestar: [{ id: 'c', vehiculo_id: 'k', usuario_id: 'l', quien: 'Luis', estado: 'vigente' }],
      multas: [{ id: 'm', vehiculo_id: 'k', fecha: '2026-12-12', motivo: 'Velocidad', importe: '185000.00' }],
    });
    expect(m.actual).toMatchObject({ vehiculo: { nombre: 'Kangoo 1', kilometros: 99640 }, entregando: { a: 'Luis' } });
    expect(m.contestar[0]!.vehiculo).toBe('Kangoo 1');
    expect(m.multas[0]).toMatchObject({ importe: 185000, eraYo: null });
  });
});
