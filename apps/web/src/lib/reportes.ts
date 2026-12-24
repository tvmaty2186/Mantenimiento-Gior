import type { EstadoOrden, OrdenResumen, TicketResumen } from '@/lib/datos/tipos';

/** Reportes para la gerencia (ADR 049): por local y por técnico, sobre las OT creadas en el período. */

const HECHAS: EstadoOrden[] = ['finalizada', 'validada'];
const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
const HORA_MS = 3600_000;

export interface FilaReporteLocal {
  id: string;
  local: string;
  creadas: number;
  correctivas: number;
  preventivas: number;
  terminadas: number;
  abiertas: number;
  fueraDePlazo: number;
  /** Promedio de horas desde que se crea hasta que se empieza. */
  respuestaHoras: number | null;
  /** Promedio de horas desde que se crea hasta que se termina. */
  solucionHoras: number | null;
  /** Preventivas ya programadas que se hicieron (0 a 100). */
  preventivasAlDia: number | null;
  tickets: number;
}

export interface FilaReporteTecnico {
  id: string;
  tecnico: string;
  asignadas: number;
  terminadas: number;
  abiertas: number;
  fueraDePlazo: number;
  /** Promedio de horas trabajadas en las terminadas, sin contar las pausas (ADR 158). */
  trabajoHoras: number | null;
  locales: number;
}

export interface Reporte {
  locales: FilaReporteLocal[];
  tecnicos: FilaReporteTecnico[];
  totales: Omit<FilaReporteLocal, 'id' | 'local'>;
}

const promedio = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null);
const horas = (desde: string | null, hasta: string | null) =>
  desde && hasta ? Math.max(0, (Date.parse(hasta) - Date.parse(desde)) / HORA_MS) : null;

/** Horas trabajadas de cada OT terminada, sin las pausas. Sin dato (nunca estuvo en curso) no cuenta. */
export const horasTrabajadas = (ordenes: OrdenResumen[], trabajo: Readonly<Record<string, number>>) =>
  ordenes.flatMap((o) => (HECHAS.includes(o.estado) && trabajo[o.id] !== undefined ? [trabajo[o.id]! / 60] : []));

/** ¿Se pasó del vencimiento? Terminada después de vencer, o todavía abierta y ya vencida. */
export function fueraDePlazo(o: OrdenResumen, ahora: number) {
  if (!o.venceEn) return false;
  const vence = Date.parse(o.venceEn);
  if (o.finalizadaEn) return Date.parse(o.finalizadaEn) > vence;
  return ABIERTAS.includes(o.estado) && vence < ahora;
}

export function resumir(ordenes: OrdenResumen[], tickets: number, ahora: number): Omit<FilaReporteLocal, 'id' | 'local'> {
  const preventivas = ordenes.filter((o) => o.tipo === 'preventiva');
  const vencidasPrev = preventivas.filter((o) => o.programadaPara && Date.parse(o.programadaPara) <= ahora);
  const sinNulos = (v: Array<number | null>) => v.filter((x): x is number => x !== null);
  return {
    creadas: ordenes.length,
    correctivas: ordenes.length - preventivas.length,
    preventivas: preventivas.length,
    terminadas: ordenes.filter((o) => HECHAS.includes(o.estado)).length,
    abiertas: ordenes.filter((o) => ABIERTAS.includes(o.estado)).length,
    fueraDePlazo: ordenes.filter((o) => fueraDePlazo(o, ahora)).length,
    respuestaHoras: promedio(sinNulos(ordenes.map((o) => horas(o.creadoEn, o.iniciadaEn)))),
    solucionHoras: promedio(sinNulos(ordenes.map((o) => horas(o.creadoEn, o.finalizadaEn)))),
    preventivasAlDia: vencidasPrev.length
      ? Math.round((vencidasPrev.filter((o) => HECHAS.includes(o.estado)).length / vencidasPrev.length) * 100)
      : null,
    tickets,
  };
}

/**
 * Arma el reporte. `desde` y `hasta` son instantes (ISO): entran las OT y los tickets creados en [desde, hasta).
 * Las OT canceladas no cuentan.
 */
export function calcularReporte(
  ordenes: OrdenResumen[],
  tickets: TicketResumen[],
  desde: string,
  hasta: string,
  ahora: number,
  /** Minutos trabajados por OT (`repo.trabajoDeOrdenes`). */
  trabajo: Readonly<Record<string, number>> = {},
): Reporte {
  const enPeriodo = (iso: string) => iso >= desde && iso < hasta;
  const ots = ordenes.filter((o) => o.estado !== 'cancelada' && enPeriodo(o.creadoEn));
  const tks = tickets.filter((t) => enPeriodo(t.creadoEn));

  const porLocal = new Map<string, { nombre: string; ots: OrdenResumen[]; tickets: number }>();
  const local = (id: string, nombre: string) => {
    let l = porLocal.get(id);
    if (!l) porLocal.set(id, (l = { nombre, ots: [], tickets: 0 }));
    return l;
  };
  for (const o of ots) local(o.localId, o.localNombre).ots.push(o);
  for (const t of tks) local(t.localId, t.localNombre).tickets++;

  const porTecnico = new Map<string, { nombre: string; ots: OrdenResumen[] }>();
  for (const o of ots) {
    o.tecnicoIds.forEach((id, i) => {
      let t = porTecnico.get(id);
      if (!t) porTecnico.set(id, (t = { nombre: o.tecnicos[i] ?? '', ots: [] }));
      t.ots.push(o);
    });
  }

  return {
    locales: [...porLocal.entries()]
      .map(([id, l]) => ({ id, local: l.nombre, ...resumir(l.ots, l.tickets, ahora) }))
      .sort((a, b) => b.creadas - a.creadas || a.local.localeCompare(b.local, 'es')),
    tecnicos: [...porTecnico.entries()]
      .map(([id, t]) => ({
        id,
        tecnico: t.nombre,
        asignadas: t.ots.length,
        terminadas: t.ots.filter((o) => HECHAS.includes(o.estado)).length,
        abiertas: t.ots.filter((o) => ABIERTAS.includes(o.estado)).length,
        fueraDePlazo: t.ots.filter((o) => fueraDePlazo(o, ahora)).length,
        trabajoHoras: promedio(horasTrabajadas(t.ots, trabajo)),
        locales: new Set(t.ots.map((o) => o.localId)).size,
      }))
      .sort((a, b) => b.asignadas - a.asignadas || a.tecnico.localeCompare(b.tecnico, 'es')),
    totales: resumir(ots, tks.length, ahora),
  };
}
