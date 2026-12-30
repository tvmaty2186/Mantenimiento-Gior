import type { Equipo, EstadoOrden, OrdenResumen, TicketResumen } from '@/lib/datos/tipos';
import { fueraDePlazo, horasTrabajadas, resumir, type FilaReporteLocal } from '@/lib/reportes';

/**
 * Indicadores (KPI) de cada local y de cada técnico (ADR 117). Dos miradas:
 * - "Ahora": cómo está hoy (OT abiertas, vencidas, por validar, tickets sin resolver, equipos parados).
 * - "Período": lo creado entre `desde` y `hasta` (mismo cálculo que Reportes, ADR 049). Las canceladas no cuentan.
 */

const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
const HECHAS: EstadoOrden[] = ['finalizada', 'validada'];
const TICKET_ABIERTO = ['abierto', 'en_revision'];
const HORA_MS = 3600_000;

export const esAbierta = (o: OrdenResumen) => ABIERTAS.includes(o.estado);
export const esVencida = (o: OrdenResumen, ahora: number) => esAbierta(o) && !!o.venceEn && Date.parse(o.venceEn) < ahora;
const esRecorrida = (o: OrdenResumen) => o.origen === 'recorrida';
const promedio = (v: number[]) => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null);
const horas = (desde: string | null, hasta: string | null) =>
  desde && hasta ? Math.max(0, (Date.parse(hasta) - Date.parse(desde)) / HORA_MS) : null;
const conValor = (v: Array<number | null>) => v.filter((x): x is number => x !== null);

export interface AhoraLocal {
  abiertas: number;
  vencidas: number;
  porValidar: number;
  ticketsAbiertos: number;
  equiposFuera: number;
  equiposConFalla: number;
  /** Cuándo se hizo la última recorrida (la más nueva, terminada o no). */
  ultimaRecorrida: string | null;
}

export interface IndicadoresLocal {
  id: string;
  local: string;
  ahora: AhoraLocal;
  periodo: Omit<FilaReporteLocal, 'id' | 'local'> & { recorridas: number };
}

export interface AhoraTecnico {
  abiertas: number;
  enCurso: number;
  vencidas: number;
  porValidar: number;
}

export interface PeriodoTecnico {
  asignadas: number;
  terminadas: number;
  correctivas: number;
  preventivas: number;
  fueraDePlazo: number;
  /** Terminadas antes del vencimiento sobre las terminadas que tenían vencimiento (0 a 100). */
  aTiempo: number | null;
  /** Promedio de horas desde que se crea hasta que la empieza. */
  respuestaHoras: number | null;
  /** Promedio de horas trabajadas en las terminadas, sin contar las pausas (ADR 158). */
  trabajoHoras: number | null;
  locales: number;
}

export interface IndicadoresTecnico {
  id: string;
  tecnico: string;
  ahora: AhoraTecnico;
  periodo: PeriodoTecnico;
  /** Última vez que terminó una OT. */
  ultimaTerminada: string | null;
}

const enPeriodo = (desde: string, hasta: string) => (iso: string) => iso >= desde && iso < hasta;

function ahoraLocal(ordenes: OrdenResumen[], tickets: TicketResumen[], equipos: Equipo[], ahora: number): Omit<AhoraLocal, 'ultimaRecorrida'> {
  const vivos = equipos.filter((e) => e.activo);
  return {
    abiertas: ordenes.filter(esAbierta).length,
    vencidas: ordenes.filter((o) => esVencida(o, ahora)).length,
    porValidar: ordenes.filter((o) => o.estado === 'finalizada').length,
    ticketsAbiertos: tickets.filter((t) => TICKET_ABIERTO.includes(t.estado)).length,
    equiposFuera: vivos.filter((e) => e.estado === 'fuera_de_servicio').length,
    equiposConFalla: vivos.filter((e) => e.estado === 'con_falla').length,
  };
}

/**
 * Indicadores de cada local. `locales` define la lista (aparecen aunque no tengan OT); las OT, tickets y equipos
 * son los de hoy más los del período (ADR 185: `ordenesDeHoyYPeriodo`); el corte se hace acá. La última recorrida puede
 * ser más vieja que el período: viene aparte (`repo.ultimasRecorridas`).
 */
export function indicadoresLocales(
  locales: Array<{ id: string; nombre: string }>,
  ordenes: OrdenResumen[],
  tickets: TicketResumen[],
  equipos: Equipo[],
  desde: string,
  hasta: string,
  ahora: number,
  recorridas: Readonly<Record<string, string>> = {},
): IndicadoresLocal[] {
  const dentro = enPeriodo(desde, hasta);
  const vigentes = ordenes.filter((o) => o.estado !== 'cancelada');
  return locales.map((l) => {
    const ots = vigentes.filter((o) => o.localId === l.id);
    const tks = tickets.filter((t) => t.localId === l.id);
    const otsPeriodo = ots.filter((o) => dentro(o.creadoEn));
    return {
      id: l.id,
      local: l.nombre,
      ahora: { ...ahoraLocal(ots, tks, equipos.filter((e) => e.localId === l.id), ahora), ultimaRecorrida: recorridas[l.id] ?? null },
      periodo: {
        ...resumir(otsPeriodo, tks.filter((t) => dentro(t.creadoEn)).length, ahora),
        recorridas: otsPeriodo.filter(esRecorrida).length,
      },
    };
  });
}

/** Indicadores de cada técnico de la lista (aparecen aunque no tengan OT). */
export function indicadoresTecnicos(
  tecnicos: Array<{ id: string; nombre: string }>,
  ordenes: OrdenResumen[],
  desde: string,
  hasta: string,
  ahora: number,
  /** Minutos trabajados por OT (`repo.trabajoDeOrdenes`). */
  trabajo: Readonly<Record<string, number>> = {},
  /** Última OT terminada de cada técnico, que puede ser anterior al período (`repo.ultimasTerminadas`). */
  ultimas: Readonly<Record<string, string>> = {},
): IndicadoresTecnico[] {
  const dentro = enPeriodo(desde, hasta);
  const vigentes = ordenes.filter((o) => o.estado !== 'cancelada');
  return tecnicos.map((t) => {
    const suyas = vigentes.filter((o) => o.tecnicoIds.includes(t.id));
    const periodo = suyas.filter((o) => dentro(o.creadoEn));
    const terminadas = periodo.filter((o) => HECHAS.includes(o.estado));
    const conVencimiento = terminadas.filter((o) => o.venceEn && o.finalizadaEn);
    return {
      id: t.id,
      tecnico: t.nombre,
      ahora: {
        abiertas: suyas.filter(esAbierta).length,
        enCurso: suyas.filter((o) => o.estado === 'en_curso').length,
        vencidas: suyas.filter((o) => esVencida(o, ahora)).length,
        porValidar: suyas.filter((o) => o.estado === 'finalizada').length,
      },
      periodo: {
        asignadas: periodo.length,
        terminadas: terminadas.length,
        correctivas: periodo.filter((o) => o.tipo === 'correctiva').length,
        preventivas: periodo.filter((o) => o.tipo === 'preventiva').length,
        fueraDePlazo: periodo.filter((o) => fueraDePlazo(o, ahora)).length,
        aTiempo: conVencimiento.length
          ? Math.round((conVencimiento.filter((o) => Date.parse(o.finalizadaEn!) <= Date.parse(o.venceEn!)).length / conVencimiento.length) * 100)
          : null,
        respuestaHoras: promedio(conValor(periodo.map((o) => horas(o.creadoEn, o.iniciadaEn)))),
        trabajoHoras: promedio(horasTrabajadas(periodo, trabajo)),
        locales: new Set(periodo.map((o) => o.localId)).size,
      },
      ultimaTerminada: ultimas[t.id] ?? null,
    };
  });
}

/** OT del técnico en el período agrupadas por local (para su tablero). */
export function porLocalDelTecnico(tecnicoId: string, ordenes: OrdenResumen[], desde: string, hasta: string) {
  const dentro = enPeriodo(desde, hasta);
  const mapa = new Map<string, { id: string; local: string; ots: number; terminadas: number }>();
  for (const o of ordenes) {
    if (o.estado === 'cancelada' || !o.tecnicoIds.includes(tecnicoId) || !dentro(o.creadoEn)) continue;
    const f = mapa.get(o.localId) ?? { id: o.localId, local: o.localNombre, ots: 0, terminadas: 0 };
    f.ots++;
    if (HECHAS.includes(o.estado)) f.terminadas++;
    mapa.set(o.localId, f);
  }
  return [...mapa.values()].sort((a, b) => b.ots - a.ots || a.local.localeCompare(b.local, 'es'));
}

/** Técnicos que trabajaron en el local en el período (para su tablero). */
export function tecnicosDelLocal(localId: string, ordenes: OrdenResumen[], desde: string, hasta: string) {
  const dentro = enPeriodo(desde, hasta);
  const mapa = new Map<string, { id: string; tecnico: string; ots: number; terminadas: number }>();
  for (const o of ordenes) {
    if (o.estado === 'cancelada' || o.localId !== localId || !dentro(o.creadoEn)) continue;
    o.tecnicoIds.forEach((id, i) => {
      const f = mapa.get(id) ?? { id, tecnico: o.tecnicos[i] ?? '', ots: 0, terminadas: 0 };
      f.ots++;
      if (HECHAS.includes(o.estado)) f.terminadas++;
      mapa.set(id, f);
    });
  }
  return [...mapa.values()].sort((a, b) => b.ots - a.ots || a.tecnico.localeCompare(b.tecnico, 'es'));
}
