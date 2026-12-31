import 'server-only';
import { estado } from '../estado';
import type { TurnoDemo } from '../tipos';

export function publicadosDemo(): Map<string, TurnoDemo> {
  const e = estado();
  if (e.turnosPublicados.size === 0 && e.publicacionesTurnos.length === 0) {
    for (const t of e.turnos.values()) e.turnosPublicados.set(t.id, { ...t });
    e.publicacionesTurnos.push({ empresaId: 'emp-demo-1', en: new Date(Date.now() - 2 * 86_400_000).toISOString(), por: 'usr-coord' });
  }
  return e.turnosPublicados;
}
