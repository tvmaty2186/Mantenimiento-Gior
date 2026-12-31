import { describe, expect, it } from 'vitest';
import { armarRecorrido, cantidadMaterial, diaEditable, dondeTarea, duracionCorta, leerDias, leerInforme, materialesValidos, sumarDias, validarTarea } from './informe';

describe('informe diario (ADR 144)', () => {
  it('lee el JSON de la base', () => {
    const i = leerInforme({
      fecha: '2026-12-21', tecnico: 'Tomás',
      tareas: [{ id: 't1', local_id: null, local: null, lugar: 'Taller', descripcion: 'Ordené', version: 2, creado_en: 'x' }],
      ordenes: [{ id: 'o1', numero: 12, titulo: 'Freidora', estado: 'en_curso', local: 'Palermo', de_ticket: true }],
      visitas: [{ tipo: 'salida', local: 'Palermo', registrada_en: 'y' }],
    });
    expect(i.tareas[0]).toMatchObject({ lugar: 'Taller', version: 2 });
    expect(dondeTarea(i.tareas[0]!)).toBe('Taller');
    expect(i.ordenes[0]).toMatchObject({ numero: 12, deTicket: true, programadaPara: null });
    expect(i.visitas[0]!.tipo).toBe('salida');
    expect(leerInforme(null).tareas).toEqual([]);
    expect(leerInforme(null).materiales).toEqual([]);
    const j = leerInforme({
      tareas: [{ id: 't', descripcion: 'x', materiales: [{ descripcion: 'Carbones', unidad: 'u', cantidad: 2 }] }],
      materiales: [{ descripcion: 'Cable', unidad: 'm', cantidad: 2.5, ot_numero: 12, hora: 'h' }],
      solicitudes: [{ id: 's', numero: 7, detalle: '6 u Cinta', ot_numero: null, tarea_id: 't1', tarea: 'Arreglé la puerta' }],
    });
    expect(j.tareas[0]!.materiales[0]).toEqual({ descripcion: 'Carbones', unidad: 'u', cantidad: 2 });
    expect(cantidadMaterial(j.materiales[0]!)).toBe('2,5 m');
    expect(j.materiales[0]!.otNumero).toBe(12);
    expect(j.solicitudes[0]).toMatchObject({ numero: 7, otNumero: null, detalle: '6 u Cinta', tareaId: 't1', tarea: 'Arreglé la puerta' });
    expect(materialesValidos([{ descripcion: 'x', unidad: 'u', cantidad: 0 }])).toBe(false);
    expect(materialesValidos([{ descripcion: 'x', unidad: 'u', cantidad: 1 }])).toBe(true);
    expect(leerDias([{ fecha: '2026-12-20', tareas: 1, ordenes: 2, visitas: 0 }])[0]!.ordenes).toBe(2);
  });
  it('lee los problemas reportados (ADR 202)', () => {
    expect(leerInforme(null).problemas).toEqual([]);
    const [p] = leerInforme({ problemas: [{ id: 'k', numero: 9, titulo: 'Tablero quemado', local: 'Palermo', equipo: null, urgencia: 'alta',
      hace_falta: 'proveedor', estado: 'convertido_en_ot', ot_numero: 31, creado_en: 'x', de_antes: true }] }).problemas;
    expect(p).toMatchObject({ numero: 9, haceFalta: 'proveedor', otNumero: 31, deAntes: true, motivo: null });
  });
  it('valida qué y dónde como la base', () => {
    expect(validarTarea({ localId: null, lugar: ' ', descripcion: 'x' })).toBe('donde');
    expect(validarTarea({ localId: 'l', lugar: '', descripcion: '  ' })).toBe('descripcion');
    expect(validarTarea({ localId: null, lugar: 'Taller', descripcion: 'Ordené' })).toBeNull();
  });
  it('días: se edita hoy y ayer', () => {
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(diaEditable('2026-12-20', '2026-12-21')).toBe(true);
    expect(diaEditable('2026-12-19', '2026-12-21')).toBe(false);
  });
});

describe('armarRecorrido (ADR 145)', () => {
  const v = (tipo: 'llegada' | 'salida', local: string, hora: string, origen: 'gps' | 'sin_ubicacion' | 'manual' = 'gps') =>
    ({ tipo, localId: local, local, registradaEn: `2026-12-21T${hora}:00.000Z`, origen }) as const;

  it('junta cada llegada con su salida y calcula el tiempo', () => {
    const r = armarRecorrido([v('salida', 'Palermo', '13:40'), v('llegada', 'Palermo', '12:00'), v('llegada', 'Belgrano', '14:10')]);
    expect(r).toEqual([
      { local: 'Palermo', llegada: '2026-12-21T12:00:00.000Z', salida: '2026-12-21T13:40:00.000Z', sinUbicacion: false, minutos: 100 },
      { local: 'Belgrano', llegada: '2026-12-21T14:10:00.000Z', salida: null, sinUbicacion: false, minutos: null },
    ]);
  });

  it('marca la salida que se cerró por falta de ubicación y la que viene del día anterior', () => {
    const r = armarRecorrido([v('salida', 'Abasto', '11:00'), v('llegada', 'Palermo', '12:00'), v('salida', 'Palermo', '12:30', 'sin_ubicacion')]);
    expect(r[0]).toMatchObject({ local: 'Abasto', llegada: null, salida: '2026-12-21T11:00:00.000Z' });
    expect(r[1]).toMatchObject({ local: 'Palermo', sinUbicacion: true, minutos: 30 });
  });

  it('duracionCorta', () => {
    expect(duracionCorta(45)).toBe('45 min');
    expect(duracionCorta(65)).toBe('1 h 05 min');
  });
});
