/**
 * Lógica pura de la tabla (sin React): ordenar, filtrar y calcular anchos.
 * Separada para poder probarla con pruebas unitarias.
 */
import { fechaLatina } from '@gior/shared';

export type TipoColumna = 'texto' | 'numero' | 'fecha' | 'estado' | 'si_no';
export type ValorCelda = string | number | boolean | Date | null | undefined;
export type Direccion = 'asc' | 'desc';

export interface OrdenColumna {
  id: string;
  dir: Direccion;
}

export interface FiltroColumna {
  /** Valores visibles (como en el autofiltro de Excel). Ausente = todos. */
  valores?: string[];
  /** Texto que debe contener la celda. */
  contiene?: string;
}

export interface PreferenciasTabla {
  version: 1;
  anchos?: Record<string, number>;
  orden?: OrdenColumna[];
  filtros?: Record<string, FiltroColumna>;
  ajustarTexto?: string[];
  /** Mostrar también lo inactivo / dado de baja (por defecto queda oculto). */
  verInactivos?: boolean;
  /** Mostrar también las columnas secundarias (por defecto quedan guardadas – ADR 158). */
  verTodas?: boolean;
}

export interface ColumnaLogica<F> {
  id: string;
  tipo?: TipoColumna;
  valor: (fila: F) => ValorCelda;
  texto?: (fila: F) => string;
}

export const VACIAS = '(Vacías)';

export function textoDe<F>(col: ColumnaLogica<F>, fila: F): string {
  if (col.texto) return col.texto(fila);
  const v = col.valor(fila);
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date) return fechaLatina(v);
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number') return v.toLocaleString('es-AR');
  return String(v);
}

const colador = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

function comparar(a: ValorCelda, b: ValorCelda, tipo: TipoColumna): number {
  const vacioA = a === null || a === undefined || a === '';
  const vacioB = b === null || b === undefined || b === '';
  if (vacioA || vacioB) return vacioA === vacioB ? 0 : vacioA ? 1 : -1; // vacías siempre al final
  if (tipo === 'numero') return Number(a) - Number(b);
  if (tipo === 'fecha') return new Date(a as string | number | Date).getTime() - new Date(b as string | number | Date).getTime();
  if (typeof a === 'boolean' || typeof b === 'boolean') return Number(a) - Number(b);
  return colador.compare(String(a), String(b));
}

export function ordenar<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], orden: readonly OrdenColumna[]): F[] {
  const criterios = orden
    .map((o) => ({ o, col: columnas.find((c) => c.id === o.id) }))
    .filter((x): x is { o: OrdenColumna; col: ColumnaLogica<F> } => x.col !== undefined);
  if (criterios.length === 0) return [...filas];
  return filas
    .map((fila, i) => ({ fila, i }))
    .sort((x, y) => {
      for (const { o, col } of criterios) {
        const r = comparar(col.valor(x.fila), col.valor(y.fila), col.tipo ?? 'texto');
        if (r !== 0) {
          const vacioX = col.valor(x.fila) == null || col.valor(x.fila) === '';
          const vacioY = col.valor(y.fila) == null || col.valor(y.fila) === '';
          // Las vacías quedan al final en ambas direcciones.
          if (vacioX !== vacioY) return r;
          return o.dir === 'asc' ? r : -r;
        }
      }
      return x.i - y.i; // orden estable
    })
    .map((x) => x.fila);
}

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Un código sin signos y sin ceros a la izquierda en cada número: "eq-000003" → "eq3". */
const claveCodigo = (s: string) => s.replace(/[^a-z0-9]/g, '').replace(/(^|[a-z])0+(?=\d)/g, '$1');

export function filtrar<F>(
  filas: readonly F[],
  columnas: readonly ColumnaLogica<F>[],
  filtros: Readonly<Record<string, FiltroColumna>>,
): F[] {
  const activos = Object.entries(filtros)
    .map(([id, f]) => ({ f, col: columnas.find((c) => c.id === id) }))
    .filter((x): x is { f: FiltroColumna; col: ColumnaLogica<F> } => x.col !== undefined && filtroActivo(x.f));
  if (activos.length === 0) return [...filas];
  return filas.filter((fila) =>
    activos.every(({ f, col }) => {
      const t = textoDe(col, fila);
      if (f.valores && !f.valores.includes(t === '' ? VACIAS : t)) return false;
      if (f.contiene && !normalizar(t).includes(normalizar(f.contiene))) return false;
      return true;
    }),
  );
}

/** Buscador de la tabla: deja las filas donde alguna columna contiene todas las palabras buscadas. */
export function buscarFilas<F>(filas: readonly F[], columnas: readonly ColumnaLogica<F>[], buscado: string): F[] {
  const palabras = normalizar(buscado).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [...filas];
  return filas.filter((fila) => {
    const todo = normalizar(columnas.map((c) => textoDe(c, fila)).join(' '));
    let codigos: string[] | null = null;
    return palabras.every((p) => {
      if (todo.includes(p)) return true;
      // Códigos sin los ceros ni los guiones (ADR 184): "EQ-3" o "eq3" encuentran EQ-000003.
      if (!/\d/.test(p)) return false;
      codigos ??= todo.split(/\s+/).map(claveCodigo);
      const buscado = claveCodigo(p);
      return buscado !== '' && codigos.some((c) => c.includes(buscado));
    });
  });
}

/**
 * Las columnas que se ven (ADR 158): las secundarias quedan guardadas hasta tocar "Ver más columnas", salvo que la
 * persona ya esté ordenando o filtrando por ellas (si no, no se entendería por qué la lista está así).
 */
export function columnasVisibles<C extends { id: string; secundaria?: boolean }>(columnas: readonly C[], p: PreferenciasTabla): C[] {
  if (p.verTodas) return [...columnas];
  return columnas.filter((c) => !c.secundaria || filtroActivo(p.filtros?.[c.id]) || (p.orden ?? []).some((o) => o.id === c.id));
}

export function filtroActivo(f: FiltroColumna | undefined): boolean {
  return !!f && (f.valores !== undefined || (f.contiene ?? '').trim() !== '');
}

/** Valores distintos de una columna para la lista del autofiltro, ordenados. */
export function valoresDistintos<F>(filas: readonly F[], col: ColumnaLogica<F>): string[] {
  const set = new Set<string>();
  let hayVacias = false;
  for (const fila of filas) {
    const t = textoDe(col, fila);
    if (t === '') hayVacias = true;
    else set.add(t);
  }
  const lista = [...set].sort((a, b) => colador.compare(a, b));
  if (hayVacias) lista.push(VACIAS);
  return lista;
}

/** Siguiente estado de orden al hacer clic en un título (asc → desc → sin orden). */
export function alternarOrden(orden: readonly OrdenColumna[], id: string, multiple: boolean): OrdenColumna[] {
  const actual = orden.find((o) => o.id === id);
  const siguiente: OrdenColumna | null = !actual ? { id, dir: 'asc' } : actual.dir === 'asc' ? { id, dir: 'desc' } : null;
  if (!multiple) return siguiente ? [siguiente] : [];
  const resto = orden.filter((o) => o.id !== id);
  if (!siguiente) return resto;
  return actual ? orden.map((o) => (o.id === id ? siguiente : o)) : [...resto, siguiente];
}

/** Anchos mínimos y máximos automáticos por tipo de columna (doc 11 §14.2). */
export const LIMITES_ANCHO: Record<TipoColumna, { min: number; max: number }> = {
  numero: { min: 72, max: 160 },
  fecha: { min: 110, max: 170 },
  estado: { min: 120, max: 200 },
  si_no: { min: 72, max: 120 },
  texto: { min: 140, max: 320 },
};

/**
 * Espacio del encabezado además del título (a 16 px de letra): relleno 24 + ícono de orden 22 +
 * botón de autofiltro 44 (tamaño táctil en celulares) + separación 6.
 * Si la persona agrandó la letra, se multiplica por la escala (ver `extraEncabezado`).
 */
export const EXTRA_ENCABEZADO = 24 + 22 + 44 + 6;

/** Espacio extra del encabezado según el tamaño de letra de la página (16 px = escala 1). */
export function extraEncabezado(escala = 1): number {
  return EXTRA_ENCABEZADO * Math.max(1, escala);
}
/** Relleno horizontal de las celdas (12 px de cada lado). */
export const RELLENO_CELDA = 24;

/**
 * Ancho automático: lo que ocupa el contenido, entre el mínimo y el máximo del tipo.
 * El título (con sus botones) nunca queda amontonado: su ancho es un piso que el máximo no puede bajar.
 */
export function anchoAutomatico(params: {
  anchoTitulo: number;
  anchosContenido: readonly number[];
  tipo: TipoColumna;
  min?: number | undefined;
  max?: number | undefined;
  escala?: number | undefined;
}): number {
  const limites = LIMITES_ANCHO[params.tipo];
  const pisoTitulo = Math.ceil(params.anchoTitulo + extraEncabezado(params.escala));
  const contenido = Math.ceil(Math.max(0, ...params.anchosContenido) + RELLENO_CELDA);
  const min = Math.max(params.min ?? limites.min, pisoTitulo);
  const max = Math.max(params.max ?? limites.max, min);
  return Math.min(Math.max(contenido, min), max);
}

/** Ancho mínimo absoluto al redimensionar a mano: el título siempre entra en una línea. */
export function anchoMinimo(anchoTitulo: number, min?: number, escala = 1): number {
  return Math.max(Math.ceil(anchoTitulo + extraEncabezado(escala)), min ?? 0, 64);
}

/** Adapta preferencias guardadas a las columnas actuales (columnas nuevas o eliminadas). */
export function adaptarPreferencias(p: PreferenciasTabla | undefined, idsColumnas: readonly string[]): PreferenciasTabla {
  const ids = new Set(idsColumnas);
  if (!p || p.version !== 1) return { version: 1 };
  const filtrarRecord = <T,>(r: Record<string, T> | undefined) =>
    r ? Object.fromEntries(Object.entries(r).filter(([k]) => ids.has(k))) : undefined;
  const resultado: PreferenciasTabla = { version: 1 };
  const anchos = filtrarRecord(p.anchos);
  const filtros = filtrarRecord(p.filtros);
  if (anchos) resultado.anchos = anchos;
  if (filtros) resultado.filtros = filtros;
  if (p.orden) resultado.orden = p.orden.filter((o) => ids.has(o.id));
  if (p.ajustarTexto) resultado.ajustarTexto = p.ajustarTexto.filter((id) => ids.has(id));
  if (p.verInactivos) resultado.verInactivos = true;
  if (p.verTodas) resultado.verTodas = true;
  return resultado;
}
