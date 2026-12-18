import type { MarcaLocal } from './tipos';

/**
 * Marcas de locales (ADR 113): junta las marcas de los locales activos sin importar mayúsculas (se muestra la
 * forma más usada), cuenta sus locales y les pone el logo. Ordenadas por cantidad de locales y después por nombre.
 */
export function marcasDeLocales(marcas: Array<string | null | undefined>, logo: (nombre: string) => string | null): MarcaLocal[] {
  const grupos = new Map<string, Map<string, number>>();
  for (const m of marcas) {
    const nombre = (m ?? '').trim().replace(/\s+/g, ' ');
    if (!nombre) continue;
    const clave = nombre.toLowerCase();
    const formas = grupos.get(clave) ?? new Map<string, number>();
    formas.set(nombre, (formas.get(nombre) ?? 0) + 1);
    grupos.set(clave, formas);
  }
  return [...grupos.values()]
    .map((formas) => {
      const [nombre] = [...formas.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0]!;
      const locales = [...formas.values()].reduce((a, b) => a + b, 0);
      return { nombre, locales, logoUrl: logo(nombre) };
    })
    .sort((a, b) => b.locales - a.locales || a.nombre.localeCompare(b.nombre, 'es'));
}

/** Iniciales para el recuadro de una marca sin logo: "Chicken Chill" → "CC", "Kentucky" → "KE". */
export function inicialesMarca(nombre: string): string {
  const palabras = nombre.trim().split(/[\s/]+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (palabras.length === 0) return '?';
  if (palabras.length === 1) return palabras[0]!.slice(0, 2).toUpperCase();
  return (palabras[0]![0]! + palabras[1]![0]!).toUpperCase();
}
