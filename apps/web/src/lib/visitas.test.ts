import { describe, expect, it } from 'vitest';
import type { AccionConUbicacion } from './datos/tipos';
import { resumirVisitas } from './visitas';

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
