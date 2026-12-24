import { describe, expect, it } from 'vitest';
import type { IntegranteCuadrilla, MiCuadrilla } from '@gior/shared';
import { companerosDeHoy, opcionesVehiculo, vistaCuadrilla } from './cuadrillas';

const HOY = '2026-12-24';
const i = (nombre: string, estado: IntegranteCuadrilla['estado']): IntegranteCuadrilla => ({ id: `i-${nombre}`, usuarioId: nombre, nombre, estado, desde: null, hasta: null, gestionable: false });
const c = (estado: MiCuadrilla['estado'], otros: IntegranteCuadrilla[], mas: Partial<MiCuadrilla> = {}): MiCuadrilla => ({
  integranteId: 'yo', estado, desde: '2026-12-24T12:15:00Z', fecha: HOY, cuadrillaId: 'c', numero: 2, desdePanel: false, sumadoPor: 'Juan', vehiculo: null, integrantes: [i('Yo', estado), ...otros], ...mas,
});

describe('tarjeta de cuadrilla (ADR 154)', () => {
  it('me sumaron: un compañero o el coordinador', () => {
    const v = vistaCuadrilla(c('invitado', [i('Juan', 'espera'), i('Ana', 'invitado')]), 'Yo', HOY);
    expect(v.titulo).toBe('Juan te sumó a su cuadrilla');
    expect(v.detalles).toEqual(['También va Ana']);
    const p = vistaCuadrilla(c('invitado', [i('Pedro', 'confirmado')], { desdePanel: true, sumadoPor: 'Carla' }), 'Yo', HOY);
    expect(p.titulo).toBe('Hoy estás en cuadrilla con Pedro');
    expect(p.detalles).toEqual(['La armó Carla']);
    expect(vistaCuadrilla(c('invitado', [i('Pedro', 'invitado')], { desdePanel: true, fecha: '2026-12-26' }), 'Yo', HOY).titulo).toMatch(/^El .*26\/12.* estás en cuadrilla con Pedro$/);
  });
  it('espero a los que invité o a la cuadrilla a la que me quiero sumar', () => {
    expect(vistaCuadrilla(c('espera', [i('Pedro', 'invitado')]), 'Yo', HOY).titulo).toBe('Esperando que confirme Pedro');
    expect(vistaCuadrilla(c('espera', [i('Ana', 'confirmado'), i('Eva', 'invitado')]), 'Yo', HOY).titulo).toBe('Esperando que confirme Ana');
  });
  it('juntos, con lo que falta y quién quiere sumarse', () => {
    const v = vistaCuadrilla(c('confirmado', [i('Pedro', 'confirmado'), i('Ana', 'invitado'), i('Eva', 'espera')]), 'Yo', HOY);
    expect(v.titulo).toBe('En cuadrilla con Pedro');
    expect(v.detalles).toEqual(['desde las 09:15', 'Esperando que confirme Ana']);
    expect(v.pedidos).toEqual([{ integranteId: 'i-Eva', titulo: 'Eva quiere sumarse a tu cuadrilla' }]);
  });
  it('para quiénes queda lo que cargo', () => {
    expect(companerosDeHoy([c('confirmado', [i('Pedro', 'confirmado'), i('Ana', 'invitado')])], 'Yo', HOY)).toEqual(['Pedro']);
    expect(companerosDeHoy([c('invitado', [i('Pedro', 'confirmado')])], 'Yo', HOY)).toEqual([]);
  });
  it('vehículos: el mío, los libres y los que tiene otro', () => {
    const auto = { id: 'k', nombre: 'Kangoo', patente: null, modelo: null };
    const datos = {
      puede: true, companeros: [], vehiculo: null, cuadrillas: [c('confirmado', [], { vehiculo: { ...auto, conductorId: null, conductor: null } })],
      vehiculos: [{ ...auto, loTiene: 'Cuadrilla 2' }, { ...auto, id: 'p', loTiene: 'Eva' }, { ...auto, id: 'l', loTiene: null }],
    };
    const r = opcionesVehiculo(datos, 'c');
    expect(r.actual?.id).toBe('k');
    expect(r.opciones.map((o) => [o.v.id, o.mio, o.deOtro])).toEqual([['k', true, null], ['p', false, 'Eva'], ['l', false, null]]);
    expect(opcionesVehiculo(datos).actual).toBeNull();
    expect(opcionesVehiculo(null).opciones).toEqual([]);
  });
});
