import 'server-only';
import { aCargoDe, permisosDe, usuarioActual } from './permisos';

/** Cuadrillas (ADR 154): a qué técnicos gestiona quien está conectado; null si no gestiona ninguno. */
export async function alcanceCuadrillas(empresaId: string): Promise<((usuarioId: string) => boolean) | null> {
  const u = await usuarioActual();
  const a = (await permisosDe(empresaId))['cuadrillas.gestionar'];
  if (!u || !a || a === 'propio') return null;
  return a === 'empresa' ? () => true : (id) => aCargoDe(u, empresaId).includes(id);
}
