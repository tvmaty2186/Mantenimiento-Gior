import type { UsoFormulario } from '@/lib/datos/tipos';

type ConUso = { uso?: UsoFormulario; tiposEquipo?: string[] };

const normal = (t: string) => t.trim().toLocaleLowerCase('es');

/**
 * Formularios sugeridos para una OT o un plan (ADR 051):
 * - con equipos elegidos: los de uso "equipo" cuyo tipo coincide (sin mayúsculas ni espacios de más);
 * - sin equipos: los de uso "local".
 * Devuelve los sugeridos primero y el resto aparte, cada grupo en el orden en que vino.
 */
export function separarSugeridos<F extends ConUso>(formularios: F[], tiposEquipoElegidos: Array<string | null | undefined>) {
  const tipos = new Set(tiposEquipoElegidos.filter((t): t is string => !!t && !!t.trim()).map(normal));
  const hayEquipos = tiposEquipoElegidos.length > 0;
  const sirve = (f: F) =>
    hayEquipos
      ? f.uso === 'equipo' && (f.tiposEquipo ?? []).some((t) => tipos.has(normal(t)))
      : f.uso === 'local';
  return { sugeridos: formularios.filter(sirve), otros: formularios.filter((f) => !sirve(f)) };
}
