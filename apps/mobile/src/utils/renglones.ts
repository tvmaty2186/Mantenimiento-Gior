import { textos } from '@gior/ui/textos';
import { leerNumero } from './numeros';

/**
 * Renglones de materiales que se confirman de a uno (ADR 196): mientras se escribe, el renglón está abierto con sus
 * campos y **Confirmar**; confirmado, queda como una línea ("1 l · Pintura blanca") con **Editar** y **Quitar**.
 * Se usa en el cierre de la OT, en Pedir materiales y en las tareas del informe diario. Acá, la lógica sin efectos.
 */

/** Cantidad escrita a mano (con coma) mayor que cero. */
export function cantidadPositiva(t: string): boolean {
  const n = leerNumero(t);
  return typeof n === 'number' && n > 0 && n <= 9_999_999;
}

/** Qué le falta a un material escrito a mano para confirmarlo, o null si está bien. */
export function problemaMaterial(m: { descripcion: string; cantidad: string }): string | null {
  if (!m.descripcion.trim()) return textos.mensajes.escribiQueMaterial;
  if (!cantidadPositiva(m.cantidad)) return textos.mensajes.cantidadMayorQueCero;
  return null;
}

/** La línea de un renglón confirmado: "1,5 kg · Cemento". */
export function lineaMaterial(cantidad: string, unidad: string | null | undefined, descripcion: string): string {
  const n = leerNumero(cantidad);
  const c = typeof n === 'number' ? String(n).replace('.', ',') : cantidad.trim();
  return `${c} ${unidad?.trim() || 'u'} · ${descripcion.trim()}`;
}

/** Al abrir la pantalla: el primer renglón a medias queda abierto; si están todos bien, ninguno. */
export function abiertoInicial<T>(lista: T[], problema: (r: T) => string | null): number | null {
  const i = lista.findIndex((r) => problema(r) !== null);
  return i === -1 ? null : i;
}

export type Cierre<T> = { ok: true; lista: T[]; quitado: number | null } | { ok: false; error: string };

/**
 * Antes de abrir otro renglón, agregar uno o confirmar: el abierto se cierra si está bien, se descarta si quedó vacío
 * y, si está a medias, no deja seguir y dice qué falta.
 */
export function cerrarAbierto<T>(lista: T[], abierto: number | null, vacio: (r: T) => boolean, problema: (r: T) => string | null): Cierre<T> {
  if (abierto === null || !lista[abierto]) return { ok: true, lista, quitado: null };
  const r = lista[abierto];
  if (vacio(r)) return { ok: true, lista: lista.filter((_, j) => j !== abierto), quitado: abierto };
  const error = problema(r);
  return error ? { ok: false, error } : { ok: true, lista, quitado: null };
}

/** Qué le falta a un renglón de Pedir materiales: un artículo del catálogo o qué necesita, y la cantidad. */
export function problemaRenglonPedido(r: { articuloId: string | null; descripcion: string; cantidad: string }): string | null {
  if (!r.articuloId && !r.descripcion.trim()) return textos.mensajes.elegiArticulo;
  if (!cantidadPositiva(r.cantidad)) return textos.mensajes.cantidadMayorQueCero;
  return null;
}
