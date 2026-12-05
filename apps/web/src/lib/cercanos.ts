import 'server-only';
import { distanciaMetros, puede, type PermisosEfectivos } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Repositorio } from './datos';

export interface TecnicoCercano {
  id: string;
  nombre: string;
  /** null si la tarea no tiene especialidad. */
  coincide: boolean | null;
  especialidades: string[];
  trabajaEnLocal: boolean;
  /** Metros hasta el local desde su última posición (null si no se sabe). */
  distanciaM: number | null;
  ultimaEn: string | null;
}

/** Posiciones de las últimas 12 horas: más viejas no sirven para saber quién está cerca. */
const VENTANA_MS = 12 * 3600_000;

/**
 * Técnicos para una tarea (OT o ticket), ordenados: primero los que tienen la especialidad de la tarea,
 * después por distancia al local (los que no tienen posición, al final) y por nombre.
 */
export async function tecnicosCercanos(
  repo: Repositorio,
  empresaId: string,
  permisos: PermisosEfectivos,
  tarea: { localId: string; areaId: string | null },
): Promise<{ lista: TecnicoCercano[]; localConUbicacion: boolean; conUbicaciones: boolean }> {
  const conUbicaciones = puede(permisos, 'tecnicos.consultar_ubicacion');
  const ahora = Date.now();
  const [tecnicos, areas, locales, posiciones] = await Promise.all([
    repo.tecnicosDetalle(empresaId),
    repo.areas(empresaId),
    repo.locales(empresaId),
    conUbicaciones
      ? repo.posiciones(empresaId, new Date(ahora - VENTANA_MS).toISOString(), new Date(ahora + 60_000).toISOString())
      : Promise.resolve([]),
  ]);
  const local = locales.find((l) => l.id === tarea.localId);
  const destino = local && local.lat !== null && local.lng !== null ? { lat: local.lat, lng: local.lng } : null;
  const ultimas = new Map<string, { lat: number; lng: number; registradaEn: string }>();
  for (const p of posiciones) ultimas.set(p.usuarioId, p);
  const nombreArea = new Map(areas.map((a) => [a.id, a.nombre]));
  const lista = tecnicos
    .map((t): TecnicoCercano => {
      const u = ultimas.get(t.id);
      return {
        id: t.id,
        nombre: t.nombre,
        coincide: tarea.areaId ? t.especialidades.includes(tarea.areaId) : null,
        especialidades: t.especialidades.map((e) => nombreArea.get(e) ?? '').filter(Boolean),
        trabajaEnLocal: t.locales.includes(tarea.localId),
        distanciaM: u && destino ? distanciaMetros(u.lat, u.lng, destino.lat, destino.lng) : null,
        ultimaEn: u?.registradaEn ?? null,
      };
    })
    .sort(
      (a, b) =>
        Number(b.coincide === true) - Number(a.coincide === true) ||
        (a.distanciaM ?? Infinity) - (b.distanciaM ?? Infinity) ||
        Number(b.trabajaEnLocal) - Number(a.trabajaEnLocal) ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
  return { lista, localConUbicacion: !!destino, conUbicaciones };
}

/** Por qué la lista no puede ordenar por distancia (o null si puede). */
export function avisoCercanos(c: { localConUbicacion: boolean; conUbicaciones: boolean }): string | null {
  if (!c.conUbicaciones) return textos.mensajes.sinPermisoUbicacion;
  return c.localConUbicacion ? null : textos.mensajes.localSinUbicacion;
}
