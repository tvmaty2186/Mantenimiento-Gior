import type { CuadrillasDelDia } from '@gior/shared';

/** Los técnicos activos, de las cuadrillas del día. */
export function tecnicosDe(dia: CuadrillasDelDia | null): Array<{ id: string; nombre: string }> {
  const mapa = new Map((dia?.sueltos ?? []).map((s) => [s.id, s.nombre]));
  for (const c of dia?.cuadrillas ?? []) for (const i of c.integrantes) mapa.set(i.usuarioId, i.nombre);
  return [...mapa].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
