import { describe, expect, it } from 'vitest';
import { leerCuadrillas, leerMiCuadrilla } from './cuadrillas';
import { armarEscena, leerEnVivo } from './en-vivo';

const AHORA = new Date('2026-12-24T15:00:00Z');
const hace = (min: number) => new Date(AHORA.getTime() - min * 60_000).toISOString();
const int = (id: string, estado = 'confirmado') => ({ id: `i-${id}`, usuario_id: id, nombre: id, estado, desde: null, hasta: null, gestionable: true });
const auto = (id: string, conductor: string | null = null) => ({ id, nombre: id, patente: null, modelo: null, conductor_id: conductor, conductor });
const dia = leerCuadrillas({
  fecha: '2026-12-24',
  cuadrillas: [
    { id: 'c1', numero: 1, terminada_en: null, vehiculo: auto('Kangoo', 'Ana'), integrantes: [int('Juan'), int('Ana')] },
    { id: 'c2', numero: 2, terminada_en: null, vehiculo: null, integrantes: [int('Pedro'), int('Luis')] },
  ],
  sueltos: [{ id: 'Eva', nombre: 'Eva', vehiculo: auto('Partner') }],
  vehiculos: [{ id: 'k', nombre: 'Kangoo', lo_tiene: 'Cuadrilla 1' }, { id: 'p', nombre: 'Partner', lo_tiene: 'Eva' }, { id: 'x', nombre: 'Otro', lo_tiene: null }],
});
const lugar = (id: string, lat: number, clase = 'local') => ({ id, nombre: id, marca: 'M', clase, lat, lng: -58, radio_m: 100 });
const orden = (local: string, en_curso = false) => ({ id: 'o', numero: 7, titulo: 'T', local_id: local, en_curso });
const tec = (id: string, lat: number | null, min: number, extra = {}) => ({ id, nombre: id, lat, lng: -58, registrada_en: lat === null ? null : hace(min), visita: null, orden: null, ...extra });
const vivo = (tecnicos: unknown[], pedidos: unknown[] = []) => leerEnVivo({ lugares: [lugar('A', -34), lugar('B', -34.1), lugar('C', -34.2), lugar('S', -34.3, 'sitio')], tecnicos, pedidos });

describe('cuadrillas en vivo (ADR 155)', () => {
  it('ubica por visita, por posición, en viaje, detenido y sin señal', () => {
    const e = armarEscena(dia, vivo([
      tec('Juan', -34.002, 30, { visita: { local_id: 'A', desde: hace(90) } }),
      tec('Ana', -34.05, 1, { visita: { local_id: 'A', desde: hace(90) } }),
      tec('Pedro', -34.05, 20),
      tec('Luis', -34.1, 50),
      tec('Eva', -34.3, 5),
      tec('Nadie', null, 0),
    ]), AHORA);
    const de = Object.fromEntries(e.personas.map((p) => [p.id, [p.estado, p.lugar?.id ?? null, p.desde !== null, p.haceMin]]));
    expect(de).toEqual({
      Juan: ['lugar', 'A', true, 30], Ana: ['viaje', null, false, 1], Pedro: ['detenido', null, false, 20],
      Luis: ['sin_senal', null, false, 50], Eva: ['lugar', 'S', false, 5], Nadie: ['sin_senal', null, false, null],
    });
    expect(e.cuenta).toEqual({ lugar: 2, viaje: 2, sinSenal: 2, vehiculosEnUso: 2, vehiculos: 3 });
    // La cuadrilla 1 está repartida: el vehículo va con quien maneja.
    expect(e.calle.find((g) => g.numero === 1)!.vehiculo?.nombre).toBe('Kangoo');
    expect(e.puntos.find((p) => p.lugar.id === 'A')!.grupos[0]).toMatchObject({ numero: 1, vehiculo: null, vehiculoAparte: true });
    expect(e.puntos.find((p) => p.lugar.id === 'S')!.grupos[0]).toMatchObject({ numero: null, vehiculo: { nombre: 'Partner' } });
    // Solo las cuadrillas quedan en "sin señal"; el suelto se ve en la lista.
    expect(e.sinSenal.map((g) => g.numero)).toEqual([2]);
  });

  it('ordena los puntos: con gente, en camino y pedidos sin nadie', () => {
    const e = armarEscena(dia, vivo(
      [tec('Juan', -34.1, 1, { orden: orden('C') }), tec('Ana', -34.1, 1, { orden: orden('B', true) }), tec('Pedro', -34.05, 1, { orden: orden('C') }), tec('Luis', -34.05, 1)],
      [{ local_id: 'A', cantidad: 2, desde: 'x' }, { local_id: 'B', cantidad: 1, desde: 'x' }, { local_id: 'sin-mapa', cantidad: 1, desde: 'x' }],
    ), AHORA);
    expect(e.puntos.map((p) => [p.lugar.id, p.grupos.length, p.enCamino.length, p.pedidos])).toEqual([['B', 1, 0, 1], ['C', 0, 1, 0], ['A', 0, 0, 2]]);
    expect(e.puntos[0]!.grupos[0]!.orden?.localId).toBe('B');
    expect(e.otrosConPedidos).toBe(1);
  });

  it('en un lugar no muestra la OT de otro que todavía no empezó', () => {
    const e = armarEscena(dia, vivo([tec('Eva', -34, 1, { orden: orden('C') })]), AHORA, 0);
    expect(e.puntos[0]!.grupos[0]!.orden).toBeNull();
  });

  it('lee los vehículos de la app', () => {
    const m = leerMiCuadrilla({ puede: true, vehiculo: auto('Kangoo', 'Ana'), vehiculos: [{ id: 'k', nombre: 'Kangoo', lo_tiene: 'Eva' }] });
    expect(m.vehiculo).toMatchObject({ nombre: 'Kangoo', conductorId: 'Ana' });
    expect(m.vehiculos[0]!.loTiene).toBe('Eva');
    expect(leerMiCuadrilla(null).vehiculos).toEqual([]);
  });
});
