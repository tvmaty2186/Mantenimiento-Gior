import 'server-only';
import type { Repositorio } from '@/lib/datos';

/** Opciones del formulario de plan: locales, equipos y especialidades activos, formularios publicados y técnicos. */
export async function opcionesPlan(repo: Repositorio, empresaId: string) {
  const [locales, areas, equipos, formularios, tecnicos] = await Promise.all([
    repo.locales(empresaId),
    repo.areas(empresaId),
    repo.equipos(empresaId),
    repo.formularios(empresaId),
    repo.tecnicos(empresaId),
  ]);
  return {
    locales: locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre })),
    areas: areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre })),
    equipos: equipos.filter((e) => e.activo).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId, tipo: e.tipo })),
    formularios: formularios.filter((f) => f.estado === 'publicado').map((f) => ({ id: f.id, nombre: f.nombre, uso: f.uso, tiposEquipo: f.tiposEquipo })),
    tecnicos: tecnicos.map((t) => ({ id: t.id, nombre: t.nombre })),
  };
}
