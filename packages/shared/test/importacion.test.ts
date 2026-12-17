import { describe, expect, it } from 'vitest';
import { analizarArticulos, analizarEquipos, analizarHerramientas, analizarLocales, analizarPersonal, leerFecha, normalizarTexto } from '../src/importacion';

const sinCodigos = { codigosExistentes: new Set<string>() };

describe('importar locales', () => {
  it('lee la planilla del grupo: marca, local, localidad, sociedad y CUIT (ADR 085)', () => {
    const r = analizarLocales(
      [
        ['Marca', 'Local', 'Localidad', 'Dirección', 'SOCIEDAD', 'CUIT'],
        ['Kentucky', 'Caseros', 'TRES DE FEBRERO', 'Justo José de Urquiza 4797', 'Piandisetta SA', 30714303178.0],
        ['Dandy ', 'dandy Santa Fe', 'CABA', 'Av. Santa Fe 801', 'Fermate sa', 30711589461],
        ['Kentucky', 'Luján', 'LUJÁN', 'San Martin\n201', 'Piandisetta  SA', '30-71430317-8'],
        ['Kentucky', 'Mal', 'CABA', '', 'Otra SA', 30714303179],
        ['Mantenimiento', 'Bruselas', 'CABA', '', 'Colmena SA', 30714303178],
      ],
      sinCodigos,
    );
    expect(r.errorGeneral).toBeNull();
    expect(r.filas[0]?.datos).toMatchObject({
      nombre: 'Kentucky Caseros', marca: 'Kentucky', localidad: 'TRES DE FEBRERO', razonSocial: 'Piandisetta SA', cuit: '30714303178',
    });
    expect(r.filas[1]?.datos?.nombre).toBe('dandy Santa Fe');
    expect(r.filas[2]?.datos).toMatchObject({ direccion: 'San Martin 201', razonSocial: 'Piandisetta SA' });
    expect(r.filas[3]?.errores.join(' ')).toMatch(/CUIT: no es válido/);
    expect(r.filas[4]?.datos).toBeNull();
    expect(r.filas[4]?.errores.join(' ')).toMatch(/mismo CUIT figura en la fila 2/);
  });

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

  it('el tipo tiene que estar en la lista de tipos de equipo (ADR 111)', () => {
    const r = analizarEquipos(
      [
        ['Local', 'Nombre', 'Tipo'],
        ['PAL', 'Cámara 1', 'camara frigorifica'],
        ['PAL', 'Nave', 'Nave espacial'],
      ],
      { ...ref, tiposEquipo: ['Cámara frigorífica', 'Horno'] },
    );
    expect(r.filas[0]?.datos).toMatchObject({ tipo: 'Cámara frigorífica' });
    expect(r.filas[1]!.errores.join(' ')).toContain('Tipo "Nave espacial" no está en la lista');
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
    expect(e).toMatch(/No existe la especialidad "Gas"/);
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

describe('importar herramientas y personal (informe de prueba 16/12)', () => {
  it('herramientas: busca el depósito por nombre y avisa códigos repetidos', () => {
    const r = analizarHerramientas(
      [
        ['Código', 'Nombre', 'Dónde se guarda'],
        ['tal-01', 'Taladro', 'pañol central'],
        ['TAL-01', 'Otro taladro', ''],
        ['AMO-1', 'Amoladora', 'Galpón'],
      ],
      { depositos: [{ id: 'd1', nombre: 'Pañol central' }], codigosExistentes: new Set() },
    );
    expect(r.filas[0]!.datos).toMatchObject({ codigo: 'TAL-01', depositoId: 'd1' });
    expect(r.filas[1]!.errores.join(' ')).toContain('repetido');
    expect(r.filas[2]!.errores.join(' ')).toContain('Galpón');
  });

  it('personal: mail y teléfono opcionales (ADR 110), rol existente y locales si el rol los usa', () => {
    const roles = [
      { id: 'r-tec', nombre: 'Técnico', usaLocales: false },
      { id: 'r-enc', nombre: 'Encargado de local', usaLocales: true },
    ];
    const r = analizarPersonal(
      [
        ['Nombre', 'Apellido', 'Mail', 'Teléfono', 'Rol', 'Locales'],
        ['Laura', 'Gómez', 'LAURA@ejemplo.com', '', 'tecnico', ''],
        ['Pedro', '', '', '', 'Técnico', ''],
        ['Ana', '', '', '11 5555-0000', 'Encargado de local', 'PAL'],
        ['Juan', '', 'juan@ejemplo.com', '', 'Chofer', ''],
      ],
      { roles, locales: [{ id: 'l1', nombre: 'Palermo', codigo: 'PAL' }], emailsExistentes: new Set() },
    );
    expect(r.filas[0]!.datos).toMatchObject({ email: 'laura@ejemplo.com', rolId: 'r-tec', locales: [] });
    expect(r.filas[1]!.errores).toEqual([]);
    expect(r.filas[1]!.datos).toMatchObject({ nombre: 'Pedro', email: null, telefono: null });
    expect(r.filas[2]!.datos).toMatchObject({ telefono: '11 5555-0000', rolId: 'r-enc', locales: ['l1'] });
    expect(r.filas[3]!.errores.join(' ')).toContain('Rol "Chofer" no existe');
    const repetidos = analizarPersonal(
      [['Nombre', 'Apellido', 'Rol'], ['Pedro', 'Díaz', 'Técnico'], ['pedro', 'diaz', 'Técnico']],
      { roles, locales: [], emailsExistentes: new Set() },
    );
    expect(repetidos.filas[1]!.errores.join(' ')).toContain('está repetido');
  });
});
