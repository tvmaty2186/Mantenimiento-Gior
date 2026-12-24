import { describe, expect, it } from 'vitest';
import type { AccionConUbicacion, MarcaVisita } from './datos/tipos';
import { resumirMarcas, resumirVisitas } from './visitas';

const accion = (id: string, fecha: string, estado: AccionConUbicacion['estado'], distancia: number | null, por = 'Tomás', otId = 'ot-1') =>
  ({ id, fecha, otId, otNumero: 1, otTitulo: 'Horno', localNombre: 'Palermo', estado, por, distanciaLocalM: distancia }) as AccionConUbicacion;

describe('resumirVisitas (ADR 071)', () => {
  it('suma el tiempo en el local de iniciar a pausar y a finalizar', () => {
    const r = resumirVisitas([
      accion('a', '2026-12-01T10:00:00Z', 'en_curso', 20),
      accion('b', '2026-12-01T10:45:00Z', 'pausada', 30),
      accion('c', '2026-12-01T11:00:00Z', 'en_curso', 10),
      accion('d', '2026-12-01T11:30:00Z', 'finalizada', 15),
    ]);
    expect(r.tecnicos).toEqual([{ tecnico: 'Tomás', acciones: 4, lejos: 0, sinDistancia: 0, minutosEnLocal: 75 }]);
    expect(r.lejos).toEqual([]);
  });

  it('marca lo hecho lejos del local y no cuenta ese tramo', () => {
    const r = resumirVisitas([
      accion('a', '2026-12-01T10:00:00Z', 'en_curso', 20),
      accion('b', '2026-12-01T12:00:00Z', 'finalizada', 640),
      accion('c', '2026-12-01T09:00:00Z', 'en_curso', null, 'Ana', 'ot-2'),
    ]);
    expect(r.tecnicos.map((t) => [t.tecnico, t.lejos, t.sinDistancia, t.minutosEnLocal])).toEqual([
      ['Tomás', 1, 0, 0],
      ['Ana', 0, 1, 0],
    ]);
    expect(r.lejos.map((a) => a.id)).toEqual(['b']);
  });
});

const marca = (id: string, fecha: string, tipo: MarcaVisita['tipo'], distancia: number | null, local = 'Palermo', usuarioId = 'u1') =>
  ({ id, fecha, tipo, localId: local, localNombre: local, usuarioId, tecnico: usuarioId === 'u1' ? 'Tomás' : 'Ana', distanciaLocalM: distancia, sinConexion: false }) as MarcaVisita;

describe('resumirMarcas (ADR 094)', () => {
  it('une cada llegada con su salida y suma las horas', () => {
    const r = resumirMarcas([
      marca('a', '2026-12-01T10:00:00Z', 'llegada', 20),
      marca('b', '2026-12-01T11:30:00Z', 'salida', 30),
      marca('c', '2026-12-01T12:00:00Z', 'llegada', 10, 'Belgrano'),
    ]);
    expect(r.tecnicos).toEqual([{ tecnico: 'Tomás', visitas: 2, minutos: 90, lejos: 0 }]);
    expect(r.visitas.map((v) => [v.localNombre, v.minutos, v.salida])).toEqual([
      ['Belgrano', null, null],
      ['Palermo', 90, '2026-12-01T11:30:00Z'],
    ]);
  });

  it('marca lejos la visita que empezó a más de 200 m, no la que terminó lejos (ADR 158)', () => {
    const r = resumirMarcas([
      marca('a', '2026-12-01T10:00:00Z', 'llegada', 640),
      marca('b', '2026-12-01T10:30:00Z', 'salida', 20),
      marca('d', '2026-12-01T11:00:00Z', 'llegada', 20),
      marca('e', '2026-12-01T11:30:00Z', 'salida', 640),
      marca('c', '2026-12-01T09:00:00Z', 'llegada', null, 'Caballito', 'u2'),
    ]);
    expect(r.tecnicos.map((t) => [t.tecnico, t.lejos])).toEqual([
      ['Tomás', 1],
      ['Ana', 0],
    ]);
    expect(r.visitas.map((v) => [v.id, v.lejos])).toEqual([['d', false], ['a', true], ['c', false]]);
  });

  it('una salida de otro local no cierra la visita', () => {
    const r = resumirMarcas([marca('a', '2026-12-01T10:00:00Z', 'llegada', 20), marca('b', '2026-12-01T11:00:00Z', 'salida', 20, 'Otro')]);
    expect(r.visitas[0]?.salida).toBeNull();
  });
});
