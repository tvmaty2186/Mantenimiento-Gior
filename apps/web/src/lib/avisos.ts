import type { OrdenResumen, TicketResumen } from './datos/tipos';

const TICKET_ABIERTO = new Set(['abierto', 'en_revision']);
const OT_PENDIENTE = new Set(['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta']);

/**
 * Pedidos de asistencia y tareas programadas de cada local (ADR 089).
 * Pide asistencia: tickets abiertos o en revisión, y OT inmediatas sin terminar.
 * Tareas programadas: OT programadas sin terminar (las preventivas también).
 */
export function avisosPorLocal(tickets: TicketResumen[], ordenes: OrdenResumen[], areaId?: string) {
  const avisos = new Map<string, { asistencia: number; programadas: number }>();
  const de = (localId: string) => {
    const a = avisos.get(localId) ?? { asistencia: 0, programadas: 0 };
    avisos.set(localId, a);
    return a;
  };
  for (const t of tickets) if (TICKET_ABIERTO.has(t.estado) && (!areaId || t.areaId === areaId)) de(t.localId).asistencia += 1;
  for (const o of ordenes) {
    if (!OT_PENDIENTE.has(o.estado) || (areaId && o.areaId !== areaId)) continue;
    if (o.atencion === 'inmediata') de(o.localId).asistencia += 1;
    else de(o.localId).programadas += 1;
  }
  return avisos;
}
