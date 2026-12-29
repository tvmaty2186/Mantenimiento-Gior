import 'server-only';
import type { Repositorio } from '@/lib/datos';

/** Locales, equipos y vehículos activos para elegir de qué es el documento. Los vehículos, solo quien los administra. */
export async function opcionesDocumento(repo: Repositorio, empresaId: string) {
  const [locales, equipos, vehiculos] = await Promise.all([repo.locales(empresaId), repo.equipos(empresaId), repo.estadoVehiculos(empresaId)]);
  return {
    locales: locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre })),
    equipos: equipos.filter((e) => e.activo).map((e) => ({ id: e.id, nombre: e.nombre, localId: e.localId })),
    vehiculos: (vehiculos ?? []).filter((v) => v.activo).map((v) => ({ id: v.id, nombre: v.nombre, detalle: v.patente ?? '' })),
  };
}
