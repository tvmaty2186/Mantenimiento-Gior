import type { Area, Tecnico } from '@/lib/datos/tipos';

export interface TecnicoSugerido {
  /** "Refrigeración · trabaja en el local", o null si no coincide nada. */
  motivo: string | null;
}

/**
 * Ordena los técnicos para asignar una OT: primero los que tienen la especialidad del área de la OT
 * y trabajan en su local, después los que cumplen una de las dos. No quita a nadie de la lista.
 */
export function sugerirTecnicos(
  tecnicos: Tecnico[],
  orden: { areaId: string | null; localId: string },
  areas: Array<Pick<Area, 'id' | 'nombre'>>,
): Array<Tecnico & TecnicoSugerido> {
  const area = areas.find((a) => a.id === orden.areaId);
  return tecnicos
    .map((t) => {
      const porArea = !!area && t.especialidades.includes(area.id);
      const porLocal = t.locales.includes(orden.localId);
      const partes = [porArea ? area.nombre : null, porLocal ? 'trabaja en el local' : null].filter(Boolean);
      return { ...t, motivo: partes.length ? partes.join(' · ') : null, puntos: Number(porArea) * 2 + Number(porLocal) };
    })
    .sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ puntos: _p, ...t }) => t);
}
