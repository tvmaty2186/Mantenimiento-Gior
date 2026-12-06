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

/** Pide a la base y guarda; sin señal devuelve lo guardado (si hay). */
export async function conCache<T>(clave: string, pedir: () => Promise<T>): Promise<ConCache<T>> {
  try {
    const datos = await pedir();
    guardar(clave, datos);
    return { datos, guardadoEn: null };
  } catch (e) {
    const g = esSinConexion(e) ? leer<T>(clave) : null;
    if (!g) throw e;
    return g;
  }
}
