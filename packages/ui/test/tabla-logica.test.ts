import { describe, expect, it } from 'vitest';
import {
  adaptarPreferencias,
  alternarOrden,
  anchoAutomatico,
  anchoMinimo,
  buscarFilas,
  columnasVisibles,
  EXTRA_ENCABEZADO,
  filtrar,
  ordenar,
  valoresDistintos,
  VACIAS,
  type ColumnaLogica,
} from '../src/componentes/tabla/logica';

interface Fila { nombre: string; cantidad: number | null; local: string }
const filas: Fila[] = [
  { nombre: 'Heladera 10', cantidad: 3, local: 'Palermo' },
  { nombre: 'heladera 2', cantidad: null, local: 'Belgrano' },
  { nombre: 'Horno', cantidad: 12, local: '' },
  { nombre: 'Campana', cantidad: 1, local: 'Palermo' },
];
const cols: ColumnaLogica<Fila>[] = [
  { id: 'nombre', valor: (f) => f.nombre },
  { id: 'cantidad', tipo: 'numero', valor: (f) => f.cantidad },
  { id: 'local', valor: (f) => f.local },
];

describe('ordenar', () => {
  it('ordena texto en español con números naturales y sin distinguir mayúsculas', () => {
    expect(ordenar(filas, cols, [{ id: 'nombre', dir: 'asc' }]).map((f) => f.nombre)).toEqual([
      'Campana', 'heladera 2', 'Heladera 10', 'Horno',
    ]);
  });
  it('números descendente con vacías siempre al final', () => {
    expect(ordenar(filas, cols, [{ id: 'cantidad', dir: 'desc' }]).map((f) => f.cantidad)).toEqual([12, 3, 1, null]);
    expect(ordenar(filas, cols, [{ id: 'cantidad', dir: 'asc' }]).map((f) => f.cantidad)).toEqual([1, 3, 12, null]);
  });
  it('orden por varias columnas', () => {
    const r = ordenar(filas, cols, [{ id: 'local', dir: 'asc' }, { id: 'nombre', dir: 'desc' }]);
    expect(r.map((f) => f.nombre)).toEqual(['heladera 2', 'Heladera 10', 'Campana', 'Horno']);
  });
});

describe('filtrar', () => {
  it('autofiltro por valores, incluidas las vacías', () => {
    expect(filtrar(filas, cols, { local: { valores: ['Palermo'] } })).toHaveLength(2);
    expect(filtrar(filas, cols, { local: { valores: [VACIAS] } }).map((f) => f.nombre)).toEqual(['Horno']);
  });
  it('contiene, sin distinguir acentos ni mayúsculas', () => {
    expect(filtrar(filas, cols, { nombre: { contiene: 'HELADÉRA' } })).toHaveLength(2);
  });
  it('lista de valores distintos ordenada con (Vacías) al final', () => {
    expect(valoresDistintos(filas, cols[2]!)).toEqual(['Belgrano', 'Palermo', VACIAS]);
  });
});

describe('alternarOrden', () => {
  it('ciclo asc → desc → sin orden', () => {
    let o = alternarOrden([], 'a', false);
    expect(o).toEqual([{ id: 'a', dir: 'asc' }]);
    o = alternarOrden(o, 'a', false);
    expect(o).toEqual([{ id: 'a', dir: 'desc' }]);
    expect(alternarOrden(o, 'a', false)).toEqual([]);
  });
  it('con Mayús agrega columnas al orden', () => {
    expect(alternarOrden([{ id: 'a', dir: 'asc' }], 'b', true)).toEqual([
      { id: 'a', dir: 'asc' }, { id: 'b', dir: 'asc' },
    ]);
  });
});

describe('anchos', () => {
  it('el título nunca queda amontonado aunque el contenido sea corto', () => {
    const ancho = anchoAutomatico({ anchoTitulo: 200, anchosContenido: [10], tipo: 'numero' });
    expect(ancho).toBeGreaterThanOrEqual(200 + EXTRA_ENCABEZADO);
  });
  it('se ajusta al contenido entre mínimo y máximo del tipo', () => {
    expect(anchoAutomatico({ anchoTitulo: 40, anchosContenido: [180], tipo: 'texto' })).toBe(204);
    expect(anchoAutomatico({ anchoTitulo: 40, anchosContenido: [900], tipo: 'texto' })).toBe(320);
    expect(anchoAutomatico({ anchoTitulo: 40, anchosContenido: [5], tipo: 'texto' })).toBe(140);
  });
  it('al redimensionar a mano no se puede achicar por debajo del título', () => {
    expect(anchoMinimo(150)).toBe(150 + EXTRA_ENCABEZADO);
  });
});

describe('preferencias', () => {
  it('se adaptan si cambian las columnas', () => {
    const p = adaptarPreferencias(
      { version: 1, anchos: { a: 100, borrada: 50 }, orden: [{ id: 'borrada', dir: 'asc' }], filtros: { a: { contiene: 'x' } } },
      ['a', 'nueva'],
    );
    expect(p).toEqual({ version: 1, anchos: { a: 100 }, orden: [], filtros: { a: { contiene: 'x' } } });
  });
  it('ignora preferencias de versiones desconocidas', () => {
    expect(adaptarPreferencias({ version: 2 } as never, ['a'])).toEqual({ version: 1 });
  });
});

describe('columnasVisibles (ADR 158)', () => {
  const columnas = [{ id: 'numero' }, { id: 'area', secundaria: true }, { id: 'vence' }];
  const ids = (p: Parameters<typeof columnasVisibles>[1]) => columnasVisibles(columnas, p).map((c) => c.id);
  it('de entrada guarda las secundarias', () => expect(ids({ version: 1 })).toEqual(['numero', 'vence']));
  it('"Ver más columnas" las muestra y se recuerda', () => {
    expect(ids({ version: 1, verTodas: true })).toEqual(['numero', 'area', 'vence']);
    expect(adaptarPreferencias({ version: 1, verTodas: true }, ['numero']).verTodas).toBe(true);
  });
  it('si está filtrando u ordenando por una, se ve', () => {
    expect(ids({ version: 1, filtros: { area: { contiene: 'gas' } } })).toContain('area');
    expect(ids({ version: 1, orden: [{ id: 'area', dir: 'asc' }] })).toContain('area');
  });
});

describe('buscarFilas con códigos (ADR 184)', () => {
  const equipos = [{ codigo: 'EQ-000003', nombre: 'Cámara' }, { codigo: 'EQ-000030', nombre: 'Horno' }, { codigo: 'HER-12', nombre: 'Taladro' }];
  const cols: ColumnaLogica<(typeof equipos)[number]>[] = [
    { id: 'codigo', valor: (f) => f.codigo },
    { id: 'nombre', valor: (f) => f.nombre },
  ];
  it('encuentra el código sin ceros ni guion', () => {
    expect(buscarFilas(equipos, cols, 'EQ-3').map((f) => f.nombre)).toEqual(['Cámara', 'Horno']);
    expect(buscarFilas(equipos, cols, 'eq30').map((f) => f.nombre)).toEqual(['Horno']);
    expect(buscarFilas(equipos, cols, 'her12').map((f) => f.nombre)).toEqual(['Taladro']);
  });
  it('lo de siempre sigue igual', () => {
    expect(buscarFilas(equipos, cols, 'camara').map((f) => f.nombre)).toEqual(['Cámara']);
    expect(buscarFilas(equipos, cols, 'xyz')).toHaveLength(0);
  });
});
