import { describe, expect, it } from 'vitest';
import type { OrdenAgenda } from '@/lib/datos/tipos';
import {
  FILTROS_VACIOS, SIN_ASIGNAR, atrasadasAntes, cantidadFiltros, delDia, filasPorTecnico, filtrarAgenda, leerFiltros, moverFecha,
  opcionesFiltros, rangoVista, sinFecha, situacion, tituloVista,
} from './agenda';

const ot = (x: Partial<OrdenAgenda> & { id: string }): OrdenAgenda => ({
  numero: 1,
  tipo: 'correctiva',
  localId: 'loc-1',
  localNombre: 'Güerrín Corrientes',
  areaId: null,
  areaNombre: null,
  estado: 'asignada',
  prioridad: 'media',
  atencion: 'programada',
  titulo: 'Freidora no calienta',
  descripcion: null,
  programadaPara: '2026-12-19T12:00:00.000Z', // 09:00 de Argentina
  venceEn: null,
  tecnicos: ['Tomás'],
  tecnicoIds: ['u-1'],
  proveedor: null,
  creadoEn: '2026-12-01T12:00:00.000Z',
  version: 1,
  iniciadaEn: null,
  finalizadaEn: null,
  equipos: [{ id: 'eq-1', codigo: 'EQ-0001', nombre: 'Freidora 2 canastos', tipo: 'Freidora' }],
  ...x,
});

const AHORA = Date.parse('2026-12-19T15:00:00.000Z'); // sábado 19/12 12:00 de Argentina

describe('almanaque: rangos de cada vista (ADR 127)', () => {
  it('el mes va de lunes a domingo, con semanas completas', () => {
    const r = rangoVista('mes', '2026-12-19');
    expect(r.desde).toBe('2026-11-30');
    expect(r.hasta).toBe('2027-01-04');
    expect(r.dias).toHaveLength(35);
    expect(r.dias[0]).toBe('2026-11-30');
    expect(r.dias.at(-1)).toBe('2027-01-03');
  });
  it('semana y día', () => {
    expect(rangoVista('semana', '2026-12-19').dias).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
    ]);
    expect(rangoVista('dia', '2026-12-19')).toEqual({ desde: '2026-12-19', hasta: '2026-12-20', dias: ['2026-12-19'] });
  });
  it('anterior y siguiente según la vista', () => {
    expect(moverFecha('mes', '2026-12-19', 1)).toBe('2027-01-01');
    expect(moverFecha('mes', '2026-01-31', -1)).toBe('2025-12-01');
    expect(moverFecha('semana', '2026-12-19', 1)).toBe('2026-12-21');
    expect(moverFecha('dia', '2026-12-31', 1)).toBe('2027-01-01');
  });
  it('títulos en dd/mm', () => {
    expect(tituloVista('mes', '2026-12-19')).toBe('Diciembre 2026');
    expect(tituloVista('semana', '2026-12-19')).toBe('14/12 – 20/12/2026');
    expect(tituloVista('dia', '2026-12-19')).toBe('sábado 19/12/2026');
  });
});

describe('almanaque: vencidas y atrasadas', () => {
  it('vencida si pasó la fecha límite y sigue abierta', () => {
    expect(situacion(ot({ id: 'a', venceEn: '2026-12-18T12:00:00.000Z' }), AHORA)).toBe('vencida');
    expect(situacion(ot({ id: 'a', venceEn: '2026-12-18T12:00:00.000Z', estado: 'finalizada' }), AHORA)).toBeNull();
  });
  it('atrasada si estaba para un día que ya pasó', () => {
    expect(situacion(ot({ id: 'a', programadaPara: '2026-12-17T12:00:00.000Z' }), AHORA)).toBe('atrasada');
    expect(situacion(ot({ id: 'a' }), AHORA)).toBeNull();
  });
  it('separa las atrasadas de antes del período y las sin fecha', () => {
    const lista = [
      ot({ id: 'vieja', programadaPara: '2026-11-10T12:00:00.000Z' }),
      ot({ id: 'vieja-cerrada', programadaPara: '2026-11-10T12:00:00.000Z', estado: 'validada' }),
      ot({ id: 'sin', programadaPara: null }),
      ot({ id: 'hoy' }),
    ];
    expect(atrasadasAntes(lista, '2026-11-30').map((o) => o.id)).toEqual(['vieja']);
    expect(sinFecha(lista).map((o) => o.id)).toEqual(['sin']);
    expect(delDia(lista, '2026-12-19').map((o) => o.id)).toEqual(['hoy']);
  });
});

describe('almanaque: filtros y búsqueda', () => {
  const lista = [
    ot({ id: 'a', numero: 12 }),
    ot({ id: 'b', numero: 13, localId: 'loc-2', localNombre: 'Kentucky Palermo', titulo: 'Cámara de frío con hielo', tecnicoIds: [], tecnicos: [], equipos: [{ id: 'eq-2', codigo: 'EQ-0002', nombre: 'Cámara', tipo: 'Refrigeración' }] }),
    ot({ id: 'c', numero: 14, estado: 'cancelada', tecnicoIds: ['u-9'], tecnicos: ['Admin inactivo'], equipos: [] }),
  ];
  const ids = (f: Partial<typeof FILTROS_VACIOS>) => filtrarAgenda(lista, { ...FILTROS_VACIOS, ...f }, AHORA).map((o) => o.id);

  it('busca sin tildes, por número, local, equipo o técnico', () => {
    expect(ids({ texto: 'camara' })).toEqual(['b']);
    expect(ids({ texto: 'OT-000012' })).toEqual(['a']);
    expect(ids({ texto: 'kentucky hielo' })).toEqual(['b']);
    expect(ids({ texto: 'EQ-0001' })).toEqual(['a']);
    expect(ids({ texto: 'inactivo' })).toEqual(['c']);
  });
  it('filtra por local, técnico (y sin asignar), tipo de equipo, equipo y estado', () => {
    expect(ids({ locales: ['loc-2'] })).toEqual(['b']);
    expect(ids({ tecnicos: [SIN_ASIGNAR] })).toEqual(['b']);
    expect(ids({ tecnicos: ['u-9', 'u-1'] })).toEqual(['a', 'c']);
    expect(ids({ tiposEquipo: ['Freidora'] })).toEqual(['a']);
    expect(ids({ equipos: ['eq-2'] })).toEqual(['b']);
    expect(ids({ estados: ['cancelada'] })).toEqual(['c']);
    expect(ids({ ocultarCerradas: true })).toEqual(['a', 'b']);
  });
  it('cuenta los filtros puestos y lee preferencias viejas o rotas', () => {
    expect(cantidadFiltros({ ...FILTROS_VACIOS, locales: ['x'], soloDemoradas: true, texto: 'algo' })).toBe(2);
    expect(leerFiltros(null)).toEqual(FILTROS_VACIOS);
    expect(leerFiltros({ locales: ['a', 3], tipos: ['otra', 'preventiva'] })).toMatchObject({ locales: ['a'], tipos: ['preventiva'] });
  });
  it('las opciones incluyen técnicos que no están en la lista de la empresa (inactivos, admins)', () => {
    const o = opcionesFiltros(lista, { tecnicos: [{ id: 'u-1', nombre: 'Tomás' }] });
    expect(o.tecnicos.map((t) => t.nombre)).toEqual(['Admin inactivo', 'Tomás']);
    expect(o.tiposEquipo.map((t) => t.id)).toEqual(['Freidora', 'Refrigeración']);
  });
});

describe('almanaque: semana por técnico', () => {
  it('una fila por técnico con OT (aunque no esté en la lista) y "Sin asignar" al final, sin filas vacías', () => {
    const filas = filasPorTecnico(
      [ot({ id: 'a' }), ot({ id: 'b', tecnicoIds: [], tecnicos: [] }), ot({ id: 'c', tecnicoIds: ['u-9'], tecnicos: ['PRUEBA Técnico'] })],
      [{ id: 'u-5', nombre: 'Ana de turno' }],
    );
    expect(filas.map((f) => f.nombre)).toEqual(['Ana de turno', 'PRUEBA Técnico', 'Tomás', '']);
    expect(filas.at(-1)!.id).toBe(SIN_ASIGNAR);
  });
});
