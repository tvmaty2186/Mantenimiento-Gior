import { esSinConexion } from '@/utils/errores';

/**
 * Lo último que bajó de la base queda guardado en el celular (ADR 062): sin señal se muestra eso.
 * Se borra todo al tocar Salir.
 */
const INDICE = 'gior.cache.claves';

function claves(): string[] {
  try {
    return JSON.parse(localStorage.getItem(INDICE) ?? '[]') as string[];
  } catch {
    return [];
  }
}

export function guardar<T>(clave: string, datos: T) {
  const k = `gior.cache.${clave}`;
  localStorage.setItem(k, JSON.stringify({ datos, guardadoEn: new Date().toISOString() }));
  const lista = claves();
  if (!lista.includes(k)) localStorage.setItem(INDICE, JSON.stringify([...lista, k]));
}

export function leer<T>(clave: string): { datos: T; guardadoEn: string } | null {
  try {
    const v = localStorage.getItem(`gior.cache.${clave}`);
    return v ? (JSON.parse(v) as { datos: T; guardadoEn: string }) : null;
  } catch {
    return null;
  }
}

export function borrarTodo() {
  for (const k of claves()) localStorage.removeItem(k);
  localStorage.removeItem(INDICE);
}

export interface ConCache<T> {
  datos: T;
  /** Si viene de lo guardado (sin señal): cuándo se guardó. Con señal, null. */
  guardadoEn: string | null;
}

/**
 * Cuándo falló la red por última vez. Sin señal, cada pedido tarda unos segundos en fallar (el cliente
 * reintenta); mientras la falla es reciente se muestra lo guardado enseguida (ADR 180).
 */
let ultimaFallaRed = 0;
const RECIENTE_MS = 20_000;

export function huboFallaRed() {
  ultimaFallaRed = Date.now();
}

/** Pide a la base y guarda; sin señal devuelve lo guardado (si hay). */
export async function conCache<T>(clave: string, pedir: () => Promise<T>): Promise<ConCache<T>> {
  if (Date.now() - ultimaFallaRed < RECIENTE_MS) {
    const g = leer<T>(clave);
    if (g) {
      // Se sigue probando de fondo: si vuelve la señal, lo nuevo queda guardado para la próxima.
      pedir()
        .then((datos) => {
          guardar(clave, datos);
          ultimaFallaRed = 0;
        })
        .catch(() => {});
      return g;
    }
  }
  try {
    const datos = await pedir();
    guardar(clave, datos);
    ultimaFallaRed = 0;
    return { datos, guardadoEn: null };
  } catch (e) {
    const sinRed = esSinConexion(e);
    if (sinRed) huboFallaRed();
    const g = sinRed ? leer<T>(clave) : null;
    if (!g) throw e;
    return g;
  }
}
