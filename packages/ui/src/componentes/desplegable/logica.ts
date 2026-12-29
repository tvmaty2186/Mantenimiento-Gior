/** Lógica pura del desplegable (sin React), probada en `test/desplegable-logica.test.ts`. */

import type { ReactNode } from 'react';

export interface OpcionDesplegable {
  id: string;
  nombre: string;
  /**
   * Por qué la opción no es la ideal para lo que se está cargando (ej.: "No está de turno").
   * Se muestran en una segunda línea, chica y gris, dentro de la lista (ADR 058).
   */
  motivos?: string[];
  /** Foto chica a la izquierda del nombre (dirección de la imagen). */
  imagen?: string;
  /** Filtro sugerido: `true` va en "Sugeridos", `false` en "Otros". Sin definir: lista sin grupos. */
  sugerida?: boolean;
  /** Ícono a la izquierda del nombre, en la lista y en el campo (en lugar del redondel). */
  icono?: ReactNode;
  /** Separa la lista con una línea fina cada vez que cambia (sin título). */
  tramo?: string;
}

export interface GrupoDesplegable {
  /** `null`: lista sin títulos de grupo. */
  clave: 'sugeridos' | 'otros' | null;
  opciones: OpcionDesplegable[];
}

/** Minúsculas y sin tildes: "Refrigeración" se encuentra escribiendo "refrigeracion". */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Opciones cuyo nombre contiene todas las palabras buscadas, en cualquier orden. */
export function buscar(opciones: OpcionDesplegable[], busqueda: string): OpcionDesplegable[] {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return opciones;
  return opciones.filter((o) => {
    const nombre = normalizar(o.nombre);
    return palabras.every((p) => nombre.includes(p));
  });
}

/** Separa en "Sugeridos" y "Otros" si alguna opción lo indica; si no, un solo grupo sin título. Grupos vacíos no se muestran. */
export function agrupar(opciones: OpcionDesplegable[]): GrupoDesplegable[] {
  if (!opciones.some((o) => o.sugerida !== undefined)) return opciones.length ? [{ clave: null, opciones }] : [];
  const grupos: GrupoDesplegable[] = [
    { clave: 'sugeridos', opciones: opciones.filter((o) => o.sugerida !== false) },
    { clave: 'otros', opciones: opciones.filter((o) => o.sugerida === false) },
  ];
  return grupos.filter((g) => g.opciones.length > 0);
}

/**
 * Elegir o quitar una opción. En opción única, elegir reemplaza; tocar la elegida la quita solo si el campo
 * es opcional.
 */
export function alternar(valor: string[], id: string, multiple: boolean, opcional = false): string[] {
  if (!multiple) return opcional && valor.includes(id) ? [] : [id];
  return valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id];
}
