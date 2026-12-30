/**
 * Importación de locales, equipos, artículos de stock, herramientas y personal desde planillas (Excel).
 * Lógica pura: recibe las filas ya leídas del archivo y devuelve, por cada fila, los datos listos
 * para guardar o la lista de problemas en español. La base vuelve a validar todo al guardar.
 */

import type { CodigoPermiso } from './permisos';
import { cuitValido, limpiarCuit } from './cuit';

export type TipoImportacion = 'locales' | 'equipos' | 'articulos' | 'herramientas' | 'personal';

/** Permiso que hace falta para importar cada tipo: el mismo que para darlo de alta a mano. */
export const PERMISO_IMPORTAR = {
  locales: 'locales.crear',
  equipos: 'equipos.crear',
  articulos: 'articulos.administrar',
  herramientas: 'herramientas.administrar',
  personal: 'usuarios.invitar',
} as const satisfies Record<TipoImportacion, CodigoPermiso>;

export interface ColumnaImportacion {
  clave: string;
  titulo: string;
  obligatoria: boolean;
  /** Otros títulos aceptados (sin importar mayúsculas ni tildes). */
  alias?: readonly string[];
  ejemplo: string | number;
  /** Qué se puede poner, para la hoja "Cómo completar" de la plantilla y la tabla de la pantalla (ADR 184). */
  valores?: string;
}

export const COLUMNAS_IMPORTACION: Record<TipoImportacion, readonly ColumnaImportacion[]> = {
  locales: [
    { clave: 'nombre', titulo: 'Nombre', obligatoria: true, alias: ['local', 'nombre del local'], ejemplo: 'Palermo Soho' },
    { clave: 'codigo', titulo: 'Código', obligatoria: false, alias: ['cod'], ejemplo: 'PAL', valores: 'Corto y único. Si ya existe, la fila se saltea.' },
    { clave: 'direccion', titulo: 'Dirección', obligatoria: false, alias: ['domicilio'], ejemplo: 'Honduras 4800, CABA' },
    { clave: 'telefono', titulo: 'Teléfono', obligatoria: false, alias: ['tel'], ejemplo: '11 4831-0000' },
    { clave: 'horario', titulo: 'Horario', obligatoria: false, alias: ['horario de atencion'], ejemplo: 'Lun a dom 8 a 24' },
    { clave: 'lat', titulo: 'Latitud', obligatoria: false, alias: ['lat'], ejemplo: -34.5885, valores: 'Con la longitud, o las dos vacías: se ubica con la dirección.' },
    { clave: 'lng', titulo: 'Longitud', obligatoria: false, alias: ['lng', 'lon', 'long'], ejemplo: -58.4305, valores: 'Con la latitud, o las dos vacías.' },
    { clave: 'radioM', titulo: 'Radio (m)', obligatoria: false, alias: ['radio', 'radio de tolerancia'], ejemplo: 150, valores: 'Metros alrededor del local. Vacío: 150.' },
    { clave: 'marca', titulo: 'Marca', obligatoria: false, ejemplo: 'Kentucky' },
    { clave: 'localidad', titulo: 'Localidad', obligatoria: false, alias: ['partido', 'ciudad'], ejemplo: 'CABA' },
    { clave: 'razonSocial', titulo: 'Razón social', obligatoria: false, alias: ['sociedad', 'empresa'], ejemplo: 'Piandisetta SA' },
    { clave: 'cuit', titulo: 'CUIT', obligatoria: false, ejemplo: '30-71430317-8', valores: '11 números, con o sin guiones.' },
  ],
  equipos: [
    { clave: 'local', titulo: 'Local', obligatoria: true, alias: ['codigo del local', 'local (nombre o codigo)'], ejemplo: 'Palermo Soho', valores: 'Nombre o código de un local activo.' },
    { clave: 'nombre', titulo: 'Nombre', obligatoria: true, alias: ['equipo', 'nombre del equipo'], ejemplo: 'Cámara frigorífica' },
    { clave: 'codigo', titulo: 'Código', obligatoria: false, alias: ['cod'], ejemplo: 'EQ-000001', valores: 'Vacío: se numera solo. Si ya existe, la fila se saltea.' },
    { clave: 'area', titulo: 'Especialidad', obligatoria: false, alias: ['rubro', 'area'], ejemplo: 'Refrigeración', valores: 'Una de las especialidades de la empresa.' },
    { clave: 'tipo', titulo: 'Tipo', obligatoria: false, ejemplo: 'Cámara', valores: 'Uno de los tipos de equipo de la empresa.' },
    { clave: 'marca', titulo: 'Marca', obligatoria: false, ejemplo: 'Frío Sur' },
    { clave: 'modelo', titulo: 'Modelo', obligatoria: false, ejemplo: 'CF-300' },
    { clave: 'nroSerie', titulo: 'Número de serie', obligatoria: false, alias: ['serie', 'nro de serie', 'n de serie'], ejemplo: 'FS-2021-0042' },
    { clave: 'fechaInstalacion', titulo: 'Fecha de instalación', obligatoria: false, alias: ['instalacion'], ejemplo: '15/03/2021', valores: 'dd/mm/aaaa.' },
    { clave: 'garantiaHasta', titulo: 'Garantía hasta', obligatoria: false, alias: ['garantia'], ejemplo: '15/03/2024', valores: 'dd/mm/aaaa.' },
    { clave: 'ubicacionInterna', titulo: 'Ubicación en el local', obligatoria: false, alias: ['ubicacion', 'ubicacion interna'], ejemplo: 'Depósito, fondo' },
    { clave: 'estado', titulo: 'Estado', obligatoria: false, ejemplo: 'Operativo', valores: 'Operativo, Con falla, Fuera de servicio o De baja. Vacío: Operativo.' },
  ],
  articulos: [
    { clave: 'codigo', titulo: 'Código', obligatoria: true, alias: ['cod', 'codigo del articulo', 'sku'], ejemplo: 'BUR-CAM', valores: 'Único. Si ya existe, la fila se saltea.' },
    { clave: 'nombre', titulo: 'Nombre', obligatoria: true, alias: ['articulo', 'descripcion corta'], ejemplo: 'Burlete de cámara' },
    { clave: 'categoria', titulo: 'Categoría', obligatoria: false, alias: ['rubro', 'tipo'], ejemplo: 'Repuesto', valores: 'Repuesto, Insumo, Herramienta, EPP, Ropa u Otro.' },
    { clave: 'unidad', titulo: 'Unidad', obligatoria: false, alias: ['unidad de medida', 'um'], ejemplo: 'm', valores: 'u, m, kg, l, par, caja, rollo… Vacío: u.' },
    { clave: 'marca', titulo: 'Marca', obligatoria: false, ejemplo: 'Frío Sur' },
    { clave: 'stockMinimo', titulo: 'Stock mínimo', obligatoria: false, alias: ['minimo', 'stock min'], ejemplo: 10, valores: 'Número. Vacío: 0 (sin aviso).' },
    { clave: 'descripcion', titulo: 'Descripción', obligatoria: false, alias: ['detalle', 'notas'], ejemplo: 'Para cámaras de 2 puertas' },
    { clave: 'reposicionDias', titulo: 'Reposición cada (días)', obligatoria: false, alias: ['reposicion', 'reponer cada'], ejemplo: '', valores: 'Solo ropa y EPP: cada cuántos días se repone.' },
  ],
  herramientas: [
    { clave: 'codigo', titulo: 'Código', obligatoria: true, alias: ['cod', 'codigo de la herramienta'], ejemplo: 'TAL-01', valores: 'Va en el QR. Si ya existe, la fila se saltea.' },
    { clave: 'nombre', titulo: 'Nombre', obligatoria: true, alias: ['herramienta'], ejemplo: 'Taladro percutor' },
    { clave: 'marca', titulo: 'Marca', obligatoria: false, ejemplo: 'Bosch' },
    { clave: 'nroSerie', titulo: 'Número de serie', obligatoria: false, alias: ['serie', 'nro de serie', 'n de serie'], ejemplo: 'GSB-13-0042' },
    { clave: 'deposito', titulo: 'Dónde se guarda', obligatoria: false, alias: ['deposito', 'panol', 'lugar'], ejemplo: 'Pañol central', valores: 'Nombre de un pañol, depósito o taller activo.' },
    { clave: 'notas', titulo: 'Notas', obligatoria: false, alias: ['detalle', 'descripcion'], ejemplo: '' },
  ],
  personal: [
    { clave: 'nombre', titulo: 'Nombre', obligatoria: true, ejemplo: 'Laura' },
    { clave: 'apellido', titulo: 'Apellido', obligatoria: false, ejemplo: 'Gómez' },
    { clave: 'email', titulo: 'Mail', obligatoria: false, alias: ['email', 'correo', 'e-mail'], ejemplo: 'laura@ejemplo.com', valores: 'Mail o teléfono: al menos uno.' },
    { clave: 'telefono', titulo: 'Teléfono', obligatoria: false, alias: ['tel', 'celular', 'whatsapp'], ejemplo: '11 5555-0000' },
    { clave: 'rol', titulo: 'Rol', obligatoria: true, alias: ['puesto', 'perfil'], ejemplo: 'Técnico', valores: 'Uno de los roles de la empresa.' },
    { clave: 'locales', titulo: 'Locales', obligatoria: false, alias: ['local'], ejemplo: '', valores: 'Nombres o códigos separados por coma.' },
  ],
};

export const MAX_FILAS_IMPORTACION = 2000;

export type ValorCeldaImportada = string | number | boolean | Date | null | undefined;

export interface LocalImportado {
  nombre: string;
  codigo: string | null;
  direccion: string | null;
  telefono: string | null;
  horario: string | null;
  lat: number | null;
  lng: number | null;
  radioM: number;
  marca: string | null;
  localidad: string | null;
  razonSocial: string | null;
  /** Solo números (11). */
  cuit: string | null;
  activo: true;
}

export type EstadoEquipoImportado = 'operativo' | 'con_falla' | 'fuera_de_servicio' | 'de_baja';

export interface EquipoImportado {
  localId: string;
  areaId: string | null;
  codigo: string | null;
  nombre: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  nroSerie: string | null;
  fechaInstalacion: string | null;
  garantiaHasta: string | null;
  ubicacionInterna: string | null;
  estado: EstadoEquipoImportado;
  notas: null;
  activo: true;
}

export type CategoriaArticuloImportado = 'repuesto' | 'insumo' | 'herramienta' | 'epp' | 'ropa' | 'otro';

export interface ArticuloImportado {
  codigo: string;
  nombre: string;
  categoria: CategoriaArticuloImportado;
  unidad: string;
  marca: string | null;
  descripcion: string | null;
  stockMinimo: number;
  /** Solo ropa y EPP: cada cuántos días se le repone a cada técnico (ADR 072). */
  reposicionDias: number | null;
  activo: true;
}

export interface HerramientaImportada {
  codigo: string;
  nombre: string;
  marca: string | null;
  nroSerie: string | null;
  notas: string | null;
  depositoId: string | null;
}

export interface PersonaImportada {
  nombre: string;
  apellido: string | null;
  email: string | null;
  telefono: string | null;
  rolId: string;
  locales: string[];
}

export interface ReferenciasImportacion {
  locales: ReadonlyArray<{ id: string; nombre: string; codigo: string | null }>;
  areas: ReadonlyArray<{ id: string; nombre: string }>;
  /** Tipos de equipo activos de la lista (ADR 111). Sin la lista, el tipo se toma como viene. */
  tiposEquipo?: ReadonlyArray<string>;
  /** Códigos ya usados en la empresa (de locales o de equipos, según el tipo), pasados por `normalizarTexto`. */
  codigosExistentes: ReadonlySet<string>;
}

export interface FilaAnalizada<T> {
  /** Número de fila en la planilla (la 1 son los títulos). */
  numero: number;
  datos: T | null;
  errores: string[];
  /** El código ya existe en el sistema: la fila se saltea en vez de importarse (ADR 184). */
  yaExiste?: boolean;
}

export interface ResultadoAnalisis<T> {
  /** Problemas que impiden leer la planilla (faltan columnas, está vacía, es muy grande). */
  errorGeneral: string | null;
  columnasIgnoradas: string[];
  filas: FilaAnalizada<T>[];
}

export const normalizarTexto = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[º°.:*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function texto(v: ValorCeldaImportada): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

function textoOpcional(v: ValorCeldaImportada, max: number, nombre: string, errores: string[]): string | null {
  const t = texto(v);
  if (t.length > max) errores.push(`${nombre}: tiene ${t.length} caracteres (máximo ${max}).`);
  return t === '' ? null : t;
}

function leerCuit(v: ValorCeldaImportada, errores: string[]): string | null {
  if (v === null || v === undefined || v === '') return null;
  const c = limpiarCuit(v instanceof Date ? '' : v);
  if (!cuitValido(c)) {
    errores.push('CUIT: no es válido (son 11 números y el último es el verificador).');
    return null;
  }
  return c;
}

function numero(v: ValorCeldaImportada): number | null | 'invalido' {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 'invalido';
  const n = Number(texto(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 'invalido';
}

/** Acepta fechas de Excel, "dd/mm/aaaa", "dd-mm-aaaa" o "aaaa-mm-dd". Devuelve "aaaa-mm-dd". */
export function leerFecha(v: ValorCeldaImportada): string | null | 'invalida' {
  if (v === null || v === undefined || v === '') return null;
  const valida = (a: number, m: number, d: number) => {
    const f = new Date(Date.UTC(a, m - 1, d));
    return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d && a >= 1950 && a <= 2100;
  };
  const armar = (a: number, m: number, d: number) =>
    valida(a, m, d) ? `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : 'invalida';
  if (v instanceof Date) return armar(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === 'number') {
    // Número de serie de Excel (días desde 1899-12-30).
    const f = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000);
    return armar(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate());
  }
  const t = texto(v);
  let m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t);
  if (m) return armar(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return armar(Number(m[1]), Number(m[2]), Number(m[3]));
  return 'invalida';
}

const ESTADOS: Record<string, EstadoEquipoImportado> = {
  operativo: 'operativo',
  ok: 'operativo',
  'con falla': 'con_falla',
  falla: 'con_falla',
  'fuera de uso': 'fuera_de_servicio',
  'fuera de servicio': 'fuera_de_servicio',
  'de baja': 'de_baja',
  baja: 'de_baja',
};

/** Ubica cada columna conocida en la fila de títulos. */
function mapearColumnas(tipo: TipoImportacion, titulos: readonly ValorCeldaImportada[]) {
  const columnas = COLUMNAS_IMPORTACION[tipo];
  const indices = new Map<string, number>();
  const ignoradas: string[] = [];
  titulos.forEach((t, i) => {
    const n = normalizarTexto(texto(t).replace(/\(.*?\)/g, ''));
    const titulo = texto(t);
    if (!titulo) return;
    const col = columnas.find(
      (c) =>
        normalizarTexto(c.titulo.replace(/\(.*?\)/g, '')) === n ||
        normalizarTexto(c.titulo) === normalizarTexto(titulo) ||
        (c.alias ?? []).some((a) => normalizarTexto(a) === n || normalizarTexto(a) === normalizarTexto(titulo)),
    );
    if (col && !indices.has(col.clave)) indices.set(col.clave, i);
    else ignoradas.push(titulo);
  });
  const faltantes = columnas.filter((c) => c.obligatoria && !indices.has(c.clave)).map((c) => c.titulo);
  return { indices, ignoradas, faltantes };
}

const filaVacia = (f: readonly ValorCeldaImportada[]) => f.every((v) => texto(v) === '');

function analizar<T>(
  tipo: TipoImportacion,
  hoja: readonly (readonly ValorCeldaImportada[])[],
  leerFila: (valor: (clave: string) => ValorCeldaImportada, errores: string[]) => T,
  claveDuplicado: (datos: T) => string | null,
  etiquetaDuplicado: string,
  existentes: ReadonlySet<string>,
): ResultadoAnalisis<T> {
  const [titulos, ...resto] = hoja;
  if (!titulos || filaVacia(titulos)) {
    return { errorGeneral: 'La planilla está vacía. La primera fila tiene que tener los títulos de las columnas.', columnasIgnoradas: [], filas: [] };
  }
  const { indices, ignoradas, faltantes } = mapearColumnas(tipo, titulos);
  if (faltantes.length > 0) {
    return {
      errorGeneral: `Falta la columna ${faltantes.map((f) => `"${f}"`).join(' y ')}. Usá la plantilla para ver los títulos.`,
      columnasIgnoradas: ignoradas,
      filas: [],
    };
  }
  const conDatos = resto.map((f, i) => ({ f, numero: i + 2 })).filter(({ f }) => !filaVacia(f));
  if (conDatos.length === 0) {
    return { errorGeneral: 'La planilla no tiene filas con datos debajo de los títulos.', columnasIgnoradas: ignoradas, filas: [] };
  }
  if (conDatos.length > MAX_FILAS_IMPORTACION) {
    return {
      errorGeneral: `La planilla tiene ${conDatos.length} filas. El máximo por vez es ${MAX_FILAS_IMPORTACION}: dividila en varias.`,
      columnasIgnoradas: ignoradas,
      filas: [],
    };
  }
  const vistos = new Map<string, number>();
  const filas = conDatos.map(({ f, numero }) => {
    const errores: string[] = [];
    const valor = (clave: string) => {
      const i = indices.get(clave);
      return i === undefined ? undefined : f[i];
    };
    const datos = leerFila(valor, errores);
    const clave = claveDuplicado(datos);
    let yaExiste = false;
    if (clave) {
      const normal = normalizarTexto(clave);
      if (existentes.has(normal)) errores.push(`${etiquetaDuplicado} "${clave}" ya existe en el sistema.`);
      yaExiste = existentes.has(normal);
      const anterior = vistos.get(normal);
      if (anterior !== undefined) errores.push(`${etiquetaDuplicado} "${clave}" está repetido (también en la fila ${anterior}).`);
      else vistos.set(normal, numero);
    }
    return { numero, datos: errores.length === 0 ? datos : null, errores, ...(yaExiste ? { yaExiste } : {}) };
  });
  return { errorGeneral: null, columnasIgnoradas: ignoradas, filas };
}

export function analizarLocales(
  hoja: readonly (readonly ValorCeldaImportada[])[],
  ref: Pick<ReferenciasImportacion, 'codigosExistentes'>,
): ResultadoAnalisis<LocalImportado> {
  const resultado = analizar<LocalImportado>(
    'locales',
    hoja,
    (valor, errores) => {
      const espacios = (t: string | null) => (t === null ? null : t.replace(/\s+/g, ' ').trim());
      const marca = espacios(textoOpcional(valor('marca'), 60, 'Marca', errores));
      // Grupo con varias marcas (ADR 085): el local se llama "Marca Local" (Kentucky Urquiza), salvo que ya la nombre.
      let nombre = espacios(texto(valor('nombre'))) ?? '';
      if (nombre && marca && !normalizarTexto(nombre).startsWith(normalizarTexto(marca))) nombre = `${marca} ${nombre}`;
      if (!nombre) errores.push('Falta el nombre del local.');
      else if (nombre.length > 120) errores.push(`Nombre: tiene ${nombre.length} caracteres (máximo 120).`);
      const lat = numero(valor('lat'));
      const lng = numero(valor('lng'));
      if (lat === 'invalido' || (typeof lat === 'number' && (lat < -90 || lat > 90))) errores.push('Latitud: tiene que ser un número entre -90 y 90.');
      if (lng === 'invalido' || (typeof lng === 'number' && (lng < -180 || lng > 180))) errores.push('Longitud: tiene que ser un número entre -180 y 180.');
      if ((lat === null) !== (lng === null)) errores.push('Completá latitud y longitud, o dejá las dos vacías.');
      const radio = numero(valor('radioM'));
      if (radio === 'invalido' || (typeof radio === 'number' && (radio < 20 || radio > 2000 || !Number.isInteger(radio)))) {
        errores.push('Radio: tiene que ser un número entero de metros entre 20 y 2000.');
      }
      return {
        nombre,
        codigo: textoOpcional(valor('codigo'), 30, 'Código', errores),
        direccion: espacios(textoOpcional(valor('direccion'), 250, 'Dirección', errores)),
        telefono: textoOpcional(valor('telefono'), 40, 'Teléfono', errores),
        horario: textoOpcional(valor('horario'), 120, 'Horario', errores),
        lat: typeof lat === 'number' ? Math.round(lat * 1e6) / 1e6 : null,
        lng: typeof lng === 'number' ? Math.round(lng * 1e6) / 1e6 : null,
        radioM: typeof radio === 'number' ? radio : 150,
        marca,
        localidad: espacios(textoOpcional(valor('localidad'), 80, 'Localidad', errores)),
        razonSocial: espacios(textoOpcional(valor('razonSocial'), 120, 'Razón social', errores)),
        cuit: leerCuit(valor('cuit'), errores),
        activo: true,
      };
    },
    (d) => d.codigo,
    'El código',
    ref.codigosExistentes,
  );
  return { ...resultado, filas: controlarSociedades(resultado.filas) };
}

/** Una razón social tiene un solo CUIT y un CUIT es de una sola razón social (ADR 085). */
function controlarSociedades(filas: FilaAnalizada<LocalImportado>[]): FilaAnalizada<LocalImportado>[] {
  const porCuit = new Map<string, { razon: string; fila: number }>();
  const porRazon = new Map<string, { cuit: string; fila: number }>();
  return filas.map((f) => {
    const d = f.datos;
    if (!d || !d.cuit || !d.razonSocial) return f;
    const razon = normalizarTexto(d.razonSocial).replace(/[.\s]/g, '');
    const errores: string[] = [];
    const c = porCuit.get(d.cuit);
    if (c && c.razon !== razon) errores.push(`CUIT: el mismo CUIT figura en la fila ${c.fila} con otra razón social.`);
    const r = porRazon.get(razon);
    if (r && r.cuit !== d.cuit) errores.push(`CUIT: "${d.razonSocial}" tiene otro CUIT en la fila ${r.fila}.`);
    if (!c) porCuit.set(d.cuit, { razon, fila: f.numero });
    if (!r) porRazon.set(razon, { cuit: d.cuit, fila: f.numero });
    return errores.length ? { ...f, datos: null, errores: [...f.errores, ...errores] } : f;
  });
}

/** El tipo de equipo tiene que estar en la lista (ADR 111); se guarda como está escrito en la lista. */
function tipoDeLista(tipo: string | null, lista: ReadonlyArray<string> | undefined, errores: string[]): string | null {
  if (!tipo || !lista) return tipo;
  const encontrado = lista.find((t) => normalizarTexto(t) === normalizarTexto(tipo));
  if (!encontrado) errores.push(`Tipo "${tipo}" no está en la lista de tipos de equipo (Configuración › Tipos de equipo).`);
  return encontrado ?? null;
}

export function analizarEquipos(
  hoja: readonly (readonly ValorCeldaImportada[])[],
  ref: ReferenciasImportacion,
): ResultadoAnalisis<EquipoImportado> {
  const buscarLocal = (t: string) => {
    const n = normalizarTexto(t);
    return (
      ref.locales.find((l) => l.codigo !== null && normalizarTexto(l.codigo) === n) ??
      ref.locales.find((l) => normalizarTexto(l.nombre) === n)
    );
  };
  return analizar<EquipoImportado>(
    'equipos',
    hoja,
    (valor, errores) => {
      const nombre = texto(valor('nombre'));
      if (!nombre) errores.push('Falta el nombre del equipo.');
      else if (nombre.length > 120) errores.push(`Nombre: tiene ${nombre.length} caracteres (máximo 120).`);
      const textoLocal = texto(valor('local'));
      const local = textoLocal ? buscarLocal(textoLocal) : undefined;
      if (!textoLocal) errores.push('Falta el local.');
      else if (!local) errores.push(`No existe el local "${textoLocal}". Escribí el nombre o el código tal como está en el sistema.`);
      const textoArea = texto(valor('area'));
      const area = textoArea ? ref.areas.find((a) => normalizarTexto(a.nombre) === normalizarTexto(textoArea)) : undefined;
      if (textoArea && !area) errores.push(`No existe la especialidad "${textoArea}". Creala primero en Especialidades.`);
      const textoEstado = texto(valor('estado'));
      const estado = textoEstado ? ESTADOS[normalizarTexto(textoEstado)] : 'operativo';
      if (!estado) errores.push(`Estado "${textoEstado}" no válido. Usá: Operativo, Con falla, Fuera de uso o De baja.`);
      const fi = leerFecha(valor('fechaInstalacion'));
      const fg = leerFecha(valor('garantiaHasta'));
      if (fi === 'invalida') errores.push('Fecha de instalación: usá el formato dd/mm/aaaa.');
      if (fg === 'invalida') errores.push('Garantía hasta: usá el formato dd/mm/aaaa.');
      if (fi && fg && fi !== 'invalida' && fg !== 'invalida' && fg < fi) {
        errores.push('La garantía no puede vencer antes de la instalación.');
      }
      return {
        localId: local?.id ?? '',
        areaId: area?.id ?? null,
        codigo: textoOpcional(valor('codigo'), 30, 'Código', errores),
        nombre,
        tipo: tipoDeLista(textoOpcional(valor('tipo'), 60, 'Tipo', errores), ref.tiposEquipo, errores),
        marca: textoOpcional(valor('marca'), 60, 'Marca', errores),
        modelo: textoOpcional(valor('modelo'), 60, 'Modelo', errores),
        nroSerie: textoOpcional(valor('nroSerie'), 80, 'Número de serie', errores),
        fechaInstalacion: fi === 'invalida' ? null : fi,
        garantiaHasta: fg === 'invalida' ? null : fg,
        ubicacionInterna: textoOpcional(valor('ubicacionInterna'), 120, 'Ubicación', errores),
        estado: estado ?? 'operativo',
        notas: null,
        activo: true,
      };
    },
    (d) => d.codigo,
    'El código',
    ref.codigosExistentes,
  );
}

const CATEGORIAS: Record<string, CategoriaArticuloImportado> = {
  repuesto: 'repuesto',
  repuestos: 'repuesto',
  insumo: 'insumo',
  insumos: 'insumo',
  herramienta: 'herramienta',
  herramientas: 'herramienta',
  epp: 'epp',
  'elemento de proteccion personal': 'epp',
  ropa: 'ropa',
  'ropa de trabajo': 'ropa',
  otro: 'otro',
  otros: 'otro',
};

/** Artículos del catálogo de stock (ADR 080). El código es obligatorio y único por empresa; se guarda en mayúsculas. */
export function analizarArticulos(
  hoja: readonly (readonly ValorCeldaImportada[])[],
  ref: Pick<ReferenciasImportacion, 'codigosExistentes'>,
): ResultadoAnalisis<ArticuloImportado> {
  return analizar<ArticuloImportado>(
    'articulos',
    hoja,
    (valor, errores) => {
      const codigo = texto(valor('codigo')).toUpperCase();
      if (!codigo) errores.push('Falta el código del artículo.');
      else if (!/^[A-Z0-9._-]{1,30}$/.test(codigo)) {
        errores.push('Código: usá hasta 30 letras, números, punto, guion o guion bajo, sin espacios.');
      }
      const nombre = texto(valor('nombre'));
      if (!nombre) errores.push('Falta el nombre del artículo.');
      else if (nombre.length > 120) errores.push(`Nombre: tiene ${nombre.length} caracteres (máximo 120).`);
      const textoCategoria = texto(valor('categoria'));
      const categoria = textoCategoria ? CATEGORIAS[normalizarTexto(textoCategoria)] : 'repuesto';
      if (!categoria) {
        errores.push(`Categoría "${textoCategoria}" no válida. Usá: Repuesto, Insumo, Herramienta, EPP, Ropa de trabajo u Otro.`);
      }
      const unidad = texto(valor('unidad')) || 'u';
      if (unidad.length > 12) errores.push(`Unidad: tiene ${unidad.length} caracteres (máximo 12).`);
      const minimo = numero(valor('stockMinimo'));
      if (minimo === 'invalido' || (typeof minimo === 'number' && (minimo < 0 || minimo > 9_999_999_999))) {
        errores.push('Stock mínimo: tiene que ser un número igual o mayor que 0.');
      }
      const reposicion = numero(valor('reposicionDias'));
      if (reposicion === 'invalido' || (typeof reposicion === 'number' && (!Number.isInteger(reposicion) || reposicion < 1 || reposicion > 3650))) {
        errores.push('Reposición: tiene que ser un número entero de días entre 1 y 3650.');
      }
      return {
        codigo,
        nombre,
        categoria: categoria ?? 'repuesto',
        unidad,
        marca: textoOpcional(valor('marca'), 60, 'Marca', errores),
        descripcion: textoOpcional(valor('descripcion'), 1000, 'Descripción', errores),
        stockMinimo: typeof minimo === 'number' ? Math.round(minimo * 100) / 100 : 0,
        reposicionDias: typeof reposicion === 'number' ? reposicion : null,
        activo: true,
      };
    },
    (d) => d.codigo || null,
    'El código',
    ref.codigosExistentes,
  );
}

/** Busca por nombre o código, sin importar mayúsculas ni tildes. */
function buscarPorNombre<T extends { id: string; nombre: string; codigo?: string | null }>(lista: ReadonlyArray<T>, t: string): T | undefined {
  const n = normalizarTexto(t);
  return lista.find((x) => normalizarTexto(x.nombre) === n || (x.codigo ? normalizarTexto(x.codigo) === n : false));
}

export function analizarHerramientas(
  hoja: readonly (readonly ValorCeldaImportada[])[],
  ref: { depositos: ReadonlyArray<{ id: string; nombre: string }>; codigosExistentes: ReadonlySet<string> },
): ResultadoAnalisis<HerramientaImportada> {
  return analizar<HerramientaImportada>(
    'herramientas',
    hoja,
    (valor, errores) => {
      const codigo = texto(valor('codigo')).toUpperCase();
      if (!codigo) errores.push('Falta el código de la herramienta.');
      else if (!/^[A-Z0-9._-]{1,30}$/.test(codigo)) {
        errores.push('Código: usá hasta 30 letras, números, punto, guion o guion bajo, sin espacios.');
      }
      const nombre = texto(valor('nombre'));
      if (!nombre) errores.push('Falta el nombre de la herramienta.');
      else if (nombre.length > 120) errores.push(`Nombre: tiene ${nombre.length} caracteres (máximo 120).`);
      const lugar = texto(valor('deposito'));
      const deposito = lugar ? buscarPorNombre(ref.depositos, lugar) : undefined;
      if (lugar && !deposito) errores.push(`Dónde se guarda: no hay un depósito o pañol "${lugar}". Crealo primero o dejalo vacío.`);
      return {
        codigo,
        nombre,
        marca: textoOpcional(valor('marca'), 60, 'Marca', errores),
        nroSerie: textoOpcional(valor('nroSerie'), 60, 'Número de serie', errores),
        notas: textoOpcional(valor('notas'), 1000, 'Notas', errores),
        depositoId: deposito?.id ?? null,
      };
    },
    (d) => d.codigo || null,
    'El código',
    ref.codigosExistentes,
  );
}

/**
 * Personal (informe de prueba 16/12): cada fila queda como invitación sin mandar. El enlace se manda después desde
 * Personal, por mail o WhatsApp. Necesita mail o teléfono.
 */
export function analizarPersonal(
  hoja: readonly (readonly ValorCeldaImportada[])[],
  ref: {
    roles: ReadonlyArray<{ id: string; nombre: string; usaLocales: boolean }>;
    locales: ReadonlyArray<{ id: string; nombre: string; codigo: string | null }>;
    emailsExistentes: ReadonlySet<string>;
  },
): ResultadoAnalisis<PersonaImportada> {
  return analizar<PersonaImportada>(
    'personal',
    hoja,
    (valor, errores) => {
      const nombre = texto(valor('nombre')).replace(/\s+/g, ' ');
      if (!nombre) errores.push('Falta el nombre.');
      else if (nombre.length > 80) errores.push(`Nombre: tiene ${nombre.length} caracteres (máximo 80).`);
      const apellido = textoOpcional(valor('apellido'), 80, 'Apellido', errores);
      const email = (texto(valor('email')) || null)?.toLowerCase() ?? null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errores.push(`Mail: "${email}" no es un mail válido.`);
      const telefono = textoOpcional(valor('telefono'), 30, 'Teléfono', errores);
      const textoRol = texto(valor('rol'));
      const rol = textoRol ? buscarPorNombre(ref.roles, textoRol) : undefined;
      if (!textoRol) errores.push('Falta el rol.');
      else if (!rol) errores.push(`Rol "${textoRol}" no existe. Usá: ${ref.roles.map((r) => r.nombre).join(', ')}.`);
      const locales: string[] = [];
      for (const t of texto(valor('locales')).split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
        const l = buscarPorNombre(ref.locales, t);
        if (!l) errores.push(`Local "${t}" no existe.`);
        else if (!locales.includes(l.id)) locales.push(l.id);
      }
      if (rol?.usaLocales && locales.length === 0 && textoRol) errores.push(`El rol ${rol.nombre} necesita al menos un local.`);
      return { nombre, apellido, email, telefono, rolId: rol?.id ?? '', locales: rol?.usaLocales ? locales : [] };
    },
    // Sin mail ni teléfono se puede (ADR 110): el perfil se crea igual y el enlace se manda después por WhatsApp.
    (d) => d.email ?? d.telefono ?? [d.nombre, d.apellido].filter(Boolean).join(' '),
    'El mail, teléfono o nombre',
    ref.emailsExistentes,
  );
}
