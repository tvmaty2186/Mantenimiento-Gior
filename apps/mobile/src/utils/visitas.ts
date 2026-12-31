import { distanciaMetros } from '@gior/shared';

/** Local para elegir al marcar "llegué" (ADR 094). */
export interface LocalParaVisita {
  id: string;
  nombre: string;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
}

export type LocalConDistancia = LocalParaVisita & { distanciaM: number | null };

/** Cerca del local: hasta acá se sugiere solo (lo mismo que "lejos" en el panel, ADR 060). */
export const CERCA_DEL_LOCAL_M = 200;

/** Ordena los locales por cercanía a la posición; los que no tienen ubicación van al final, por nombre. */
export function localesPorCercania(locales: LocalParaVisita[], lat: number, lng: number): LocalConDistancia[] {
  return locales
    .map((l) => ({ ...l, distanciaM: l.lat === null || l.lng === null ? null : Math.round(distanciaMetros(lat, lng, l.lat, l.lng)) }))
    .sort((a, b) => {
      if (a.distanciaM === null && b.distanciaM === null) return a.nombre.localeCompare(b.nombre, 'es');
      if (a.distanciaM === null) return 1;
      if (b.distanciaM === null) return -1;
      return a.distanciaM - b.distanciaM || a.nombre.localeCompare(b.nombre, 'es');
    });
}

/** Busca por nombre o dirección, sin importar mayúsculas ni tildes. */
export function filtrarLocales<T extends LocalParaVisita>(locales: T[], texto: string): T[] {
  const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const t = normal(texto.trim());
  if (!t) return locales;
  return locales.filter((l) => normal(`${l.nombre} ${l.direccion ?? ''}`).includes(t));
}

/**
 * Locales para elegir "dónde la hiciste" en el informe diario (ADR 189). Sin texto buscado van primero (y solos)
 * los locales que el técnico tiene a cargo, por nombre; si no tiene ninguno, los primeros por nombre. Con texto,
 * se busca en todos los locales de la empresa.
 */
export function localesParaElegir<T extends LocalParaVisita>(
  todos: T[],
  asignados: ReadonlySet<string>,
  texto: string,
  maximo = 6,
): { lista: T[]; sonAsignados: boolean } {
  if (texto.trim()) return { lista: filtrarLocales(todos, texto).slice(0, maximo), sonAsignados: false };
  const mios = todos.filter((l) => asignados.has(l.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  if (mios.length) return { lista: mios, sonAsignados: true };
  return { lista: todos.slice(0, maximo), sonAsignados: false };
}

export const metros = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);
