/**
 * Reporte de errores de todos los sistemas (ADR 064): panel, app de técnicos y servidor.
 * Lo mismo en todos lados: qué se manda, cuánto mide y cómo se agrupan los iguales.
 */
export type OrigenError = 'panel' | 'app' | 'servidor';

export interface ReporteError {
  origen: OrigenError;
  mensaje: string;
  pila: string | null;
  ruta: string | null;
  version: string | null;
  dispositivo: string | null;
  empresaId: string | null;
  ocurridoEn: string;
}

export const LIMITES_ERROR = { mensaje: 500, pila: 8000, ruta: 300, version: 60, dispositivo: 200 } as const;

const recortar = (t: string | null | undefined, max: number) => {
  const v = (t ?? '').trim();
  return v ? v.slice(0, max) : null;
};

/** Mensaje y pila de cualquier cosa que se haya tirado (Error, texto, objeto). */
export function leerError(e: unknown): { mensaje: string; pila: string | null } {
  if (e instanceof Error) {
    const nombre = e.name && e.name !== 'Error' ? `${e.name}: ` : '';
    return { mensaje: `${nombre}${e.message || 'Error sin mensaje'}`, pila: e.stack ?? null };
  }
  if (typeof e === 'string') return { mensaje: e || 'Error sin mensaje', pila: null };
  try {
    return { mensaje: JSON.stringify(e) || 'Error sin mensaje', pila: null };
  } catch {
    return { mensaje: String(e), pila: null };
  }
}

/** Arma el reporte con los largos que acepta la base (reportar_error). */
export function armarReporte(
  origen: OrigenError,
  e: unknown,
  extra: { ruta?: string | null; version?: string | null; dispositivo?: string | null; empresaId?: string | null; ahora?: Date } = {},
): ReporteError {
  const { mensaje, pila } = leerError(e);
  return {
    origen,
    mensaje: recortar(mensaje, LIMITES_ERROR.mensaje) ?? 'Error sin mensaje',
    pila: recortar(pila, LIMITES_ERROR.pila),
    ruta: recortar(extra.ruta, LIMITES_ERROR.ruta),
    version: recortar(extra.version, LIMITES_ERROR.version),
    dispositivo: recortar(extra.dispositivo, LIMITES_ERROR.dispositivo),
    empresaId: extra.empresaId ?? null,
    ocurridoEn: (extra.ahora ?? new Date()).toISOString(),
  };
}

/**
 * Texto que identifica a los errores iguales (igual que privado.huella_error en la base, antes del md5):
 * origen | mensaje en minúsculas sin ids ni números | primer renglón útil de la pila sin números.
 */
export function claveHuellaError(origen: OrigenError, mensaje: string, pila: string | null): string {
  const m = mensaje
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '#')
    .replace(/[0-9]+/g, '#');
  const renglon = (pila ?? '').split('\n').find((l) => /\S/.test(l) && !/^\s*(error|typeerror|referenceerror)/i.test(l)) ?? '';
  return `${origen}|${m}|${renglon.replace(/[0-9]+/g, '#')}`;
}

/** Evita mandar mil veces el mismo error desde una pantalla: deja pasar cada huella una vez por minuto y 20 en total. */
export function crearFiltroErrores(maxTotal = 20, ventanaMs = 60_000) {
  const vistos = new Map<string, number>();
  let total = 0;
  return (r: ReporteError, ahora = Date.now()): boolean => {
    if (total >= maxTotal) return false;
    const clave = claveHuellaError(r.origen, r.mensaje, r.pila);
    const antes = vistos.get(clave);
    if (antes !== undefined && ahora - antes < ventanaMs) return false;
    vistos.set(clave, ahora);
    total += 1;
    return true;
  };
}
