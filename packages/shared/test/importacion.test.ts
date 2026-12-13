import { describe, expect, it } from 'vitest';
import { analizarArticulos, analizarEquipos, analizarLocales, leerFecha, normalizarTexto } from '../src/importacion';

const sinCodigos = { codigosExistentes: new Set<string>() };

describe('importar locales', () => {
  it('lee una planilla con títulos en otro orden, con tildes y mayúsculas distintas', () => {
    const r = analizarLocales(
      [
        ['DIRECCION', 'nombre', 'Latitud', 'Longitud', 'Radio (m)', 'Columna extra'],
        ['Honduras 4800', 'Palermo', '-34,5885', -58.4305, 80, 'x'],
      ],
      sinCodigos,
    );
    expect(r.errorGeneral).toBeNull();
    expect(r.columnasIgnoradas).toEqual(['Columna extra']);
    expect(r.filas[0]).toMatchObject({
      numero: 2,
      errores: [],
      datos: { nombre: 'Palermo', direccion: 'Honduras 4800', lat: -34.5885, lng: -58.4305, radioM: 80, codigo: null },
    });
  });

  it('acepta los títulos de la plantilla (con * en los obligatorios)', () => {
    const r = analizarLocales([['Nombre *', 'Radio (m)'], ['Uno', 100]], sinCodigos);
    expect(r.errorGeneral).toBeNull();
    expect(r.filas[0]?.datos?.radioM).toBe(100);
  });

  it('avisa si falta la columna obligatoria', () => {
    const r = analizarLocales([['Dirección'], ['algo']], sinCodigos);
    expect(r.errorGeneral).toMatch(/Falta la columna "Nombre"/);
  });

  it('marca errores por fila y no devuelve datos de filas con errores', () => {
    const r = analizarLocales(
      [
        ['Nombre', 'Código', 'Latitud', 'Longitud', 'Radio (m)'],
        ['', 'A', '', '', ''],
        ['Belgrano', 'BEL', -34.5, '', ''],
        ['Centro', 'CEN', '', '', 5],
        ['Centro 2', 'cen', '', '', ''],
        ['Palermo', 'PAL', '', '', ''],
      ],
      { codigosExistentes: new Set(['pal']) },
    );
    const errores = r.filas.map((f) => f.errores.join(' | '));
    expect(errores[0]).toMatch(/Falta el nombre/);
    expect(errores[1]).toMatch(/latitud y longitud/);
    expect(errores[2]).toMatch(/Radio/);
    expect(errores[3]).toMatch(/repetido \(también en la fila 4\)/);
    expect(errores[4]).toMatch(/ya existe en el sistema/);
    expect(r.filas.every((f) => f.datos === null)).toBe(true);
  });

  it('saltea filas vacías y numera según la planilla', () => {
    const r = analizarLocales([['Nombre'], [''], ['Uno'], [null], ['Dos']], sinCodigos);
    expect(r.filas.map((f) => f.numero)).toEqual([3, 5]);
  });

  it('rechaza planillas vacías', () => {
    expect(analizarLocales([], sinCodigos).errorGeneral).toMatch(/vacía/);
    expect(analizarLocales([['Nombre']], sinCodigos).errorGeneral).toMatch(/no tiene filas/);
  });
});

describe('importar equipos', () => {
  const ref = {
    locales: [
      { id: 'l1', nombre: 'Palermo Soho', codigo: 'PAL' },
      { id: 'l2', nombre: 'Belgrano', codigo: null },
    ],
    areas: [{ id: 'a1', nombre: 'Refrigeración' }],
    codigosExistentes: new Set(['eq-000001']),
  };

  it('encuentra el local por código o por nombre y el área sin importar tildes', () => {
    const r = analizarEquipos(
      [
        ['Local', 'Nombre', 'Área', 'Estado', 'Fecha de instalación', 'Garantía hasta'],
        ['pal', 'Cámara', 'refrigeracion', 'con falla', '15/03/2021', new Date(Date.UTC(2024, 2, 15))],
        ['BELGRANO', 'Horno', '', '', 44270, ''],
      ],
      ref,
    );
    expect(r.filas[0]?.datos).toMatchObject({
      localId: 'l1', areaId: 'a1', estado: 'con_falla', fechaInstalacion: '2021-03-15', garantiaHasta: '2024-03-15',
    });
    expect(r.filas[1]?.datos).toMatchObject({ localId: 'l2', areaId: null, estado: 'operativo', fechaInstalacion: '2021-03-15' });
  });

  it('explica cada problema en español', () => {
    const r = analizarEquipos(
      [
        ['Local', 'Nombre', 'Área', 'Estado', 'Código', 'Fecha de instalación', 'Garantía hasta'],
        ['Caballito', 'Freidora', 'Gas', 'rota', 'EQ-000001', '31/02/2021', '01/01/2020'],
      ],
      ref,
    );
    const e = r.filas[0]!.errores.join('\n');
    expect(e).toMatch(/No existe el local "Caballito"/);
    expect(e).toMatch(/No existe el área "Gas"/);
    expect(e).toMatch(/Estado "rota" no válido/);
    expect(e).toMatch(/ya existe en el sistema/);
    expect(e).toMatch(/Fecha de instalación/);
  });
});

describe('importar artículos de stock', () => {
  it('lee códigos en mayúsculas, categorías sin tildes y valores por defecto', () => {
    const r = analizarArticulos(
      [
        ['Código *', 'Nombre *', 'Categoria', 'Unidad', 'Stock mínimo', 'Reposición cada (días)'],
        ['bur-cam', 'Burlete de cámara', 'repuestos', 'm', '10,5', ''],
        ['GUA-NIT', 'Guantes de nitrilo', 'E.P.P.', '', '', 30],
      ],
      sinCodigos,
    );
    expect(r.errorGeneral).toBeNull();
    expect(r.filas[0]).toMatchObject({ errores: [], datos: { codigo: 'BUR-CAM', categoria: 'repuesto', unidad: 'm', stockMinimo: 10.5 } });
    expect(r.filas[1]).toMatchObject({ errores: [], datos: { codigo: 'GUA-NIT', categoria: 'epp', unidad: 'u', stockMinimo: 0, reposicionDias: 30 } });
  });

  it('marca códigos inválidos, repetidos o existentes, categorías desconocidas y mínimos negativos', () => {
    const r = analizarArticulos(
      [
        ['Código', 'Nombre', 'Categoría', 'Stock mínimo'],
        ['CON ESPACIO', 'Uno', 'Repuesto', 1],
        ['BUR-CAM', 'Dos', 'Comida', -1],
        ['NUEVO', 'Tres', '', 0],
        ['nuevo', '', '', 0],
      ],
      { codigosExistentes: new Set(['bur-cam']) },
    );
    const e = r.filas.flatMap((f) => f.errores).join(' | ');
    expect(e).toMatch(/sin espacios/);
    expect(e).toMatch(/ya existe en el sistema/);
    expect(e).toMatch(/Categoría "Comida" no válida/);
    expect(e).toMatch(/Stock mínimo/);
    expect(e).toMatch(/repetido \(también en la fila 4\)/);
    expect(e).toMatch(/Falta el nombre/);
    expect(r.filas[2]?.datos).not.toBeNull();
  });

  it('pide las columnas obligatorias', () => {
    expect(analizarArticulos([['Nombre'], ['Algo']], sinCodigos).errorGeneral).toMatch(/"Código"/);
  });
});

describe('utilidades', () => {
  it('normaliza textos', () => {
    expect(normalizarTexto('  Número  de Serie ')).toBe('numero de serie');
  });
  it('lee fechas en varios formatos y rechaza las imposibles', () => {
    expect(leerFecha('5/3/2021')).toBe('2021-03-05');
    expect(leerFecha('2021-03-05')).toBe('2021-03-05');
    expect(leerFecha('30/02/2021')).toBe('invalida');
    expect(leerFecha('ayer')).toBe('invalida');
    expect(leerFecha('')).toBeNull();
  });
});
