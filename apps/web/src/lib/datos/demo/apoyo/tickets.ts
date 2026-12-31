import 'server-only';
import { estado } from '../estado';
import type { TicketDemo } from '../tipos';
import { avisosOtCreadaDemo } from './avisos';
import { codigoOt } from './nombres';
import { despacharDemo } from './ordenes';
import { aCargoDe, permisosDe, puedeEn, usuarioActual } from './permisos';

/** Como la política tickets_ver: tickets.ver en el local, o quien lo creó. */
export async function puedeVerTicket(t: TicketDemo): Promise<boolean> {
  if (await puedeEn(t.empresaId, 'tickets.ver', t.localId)) return true;
  const u = await usuarioActual();
  const alcance = (await permisosDe(t.empresaId))['tickets.ver'];
  if (!!alcance && t.creadoPor === u?.usuarioId) return true;
  // ADR 132: los que hizo un técnico a cargo y los de una OT de sus técnicos.
  if (alcance !== 'locales_asignados') return false;
  const mios = aCargoDe(u, t.empresaId);
  if (mios.length === 0) return false;
  if (t.creadoPor && mios.includes(t.creadoPor)) return true;
  const ot = t.otId ? estado().ordenes.get(t.otId) : undefined;
  return !!ot && ot.asignados.some((a) => mios.includes(a.id));
}

/** Como privado.puede_aportar_ticket() (ADR 202): en un ticket técnico escriben y suben quien gestiona, quien lo reportó y el técnico de su OT. */
export async function puedeAportarTicket(t: TicketDemo): Promise<boolean> {
  if (t.tipo !== 'tecnico') return puedeVerTicket(t);
  if (await puedeEn(t.empresaId, 'tickets.gestionar', t.localId)) return true;
  const u = await usuarioActual();
  if (!u) return false;
  return t.creadoPor === u.usuarioId || !!(t.otId && estado().ordenes.get(t.otId)?.asignados.some((a) => a.id === u.usuarioId));
}

export function mensajeSistema(t: TicketDemo, texto: string, autorId: string | null) {
  t.mensajes.push({ id: crypto.randomUUID(), autorId, autorTipo: 'sistema', texto, creadoEn: new Date().toISOString() });
}

export function ticketAlDespachoDemo(t: TicketDemo) {
  const cfg = estado().despacho.get(t.empresaId);
  if (cfg?.modo !== 'automatico' || !cfg.ticketsAOt || !t.areaId || t.estado !== 'abierto') return;
  const e = estado();
  const numero = Math.max(0, ...[...e.ordenes.values()].filter((o) => o.empresaId === t.empresaId).map((o) => o.numero)) + 1;
  const id = `ot-${crypto.randomUUID()}`;
  const ahora = new Date().toISOString();
  e.ordenes.set(id, {
    id, empresaId: t.empresaId, localId: t.localId, numero, tipo: 'correctiva', titulo: t.titulo, descripcion: t.descripcion,
    prioridad: t.urgencia, atencion: t.atencion ?? 'programada', areaId: t.areaId, programadaPara: null, venceEn: null,
    estado: 'nueva', creadoEn: ahora, version: 1, ticketId: t.id,
    equipos: t.equipoId ? [t.equipoId] : [], formularios: [], asignados: [], iniciadaEn: null, finalizadaEn: null, validadaEn: null,
    historial: [{ id: crypto.randomUUID(), fecha: ahora, de: null, a: 'nueva', motivo: null, por: 'Sistema' }], comentarios: [],
  });
  t.estado = 'convertido_en_ot';
  t.otId = id;
  t.version += 1;
  mensajeSistema(t, `Se creó la ${codigoOt(numero)} automáticamente`, null);
  avisosOtCreadaDemo(e.ordenes.get(id)!, t.creadoPor);
  despacharDemo(e.ordenes.get(id)!);
}
