import { distanciaMetros } from './ubicacion';

/** Despacho de OTs y tickets (ADR 029). Mismas reglas que privado.candidatos_despacho() en la base. */
export const TIPOS_ATENCION = ['programada', 'inmediata'] as const;
export type Atencion = (typeof TIPOS_ATENCION)[number];
export const MODOS_DESPACHO = ['manual', 'automatico'] as const;
export type ModoDespacho = (typeof MODOS_DESPACHO)[number];

export interface ConfigDespacho {
  modo: ModoDespacho;
  /** En automático, un ticket con especialidad pasa solo a OT. */
  ticketsAOt: boolean;
  /** Inmediata: si nadie la empieza en estos minutos, se avisa a quien gestiona. */
  minutosRespuesta: number;
}
export const CONFIG_DESPACHO_INICIAL: ConfigDespacho = { modo: 'manual', ticketsAOt: true, minutosRespuesta: 30 };

export type TipoTurnoDespacho = 'trabajo' | 'guardia_activa' | 'guardia_pasiva' | 'vacaciones' | 'licencia' | 'franco';

export interface TecnicoDespacho {
  id: string;
  especialidades: string[];
  /** Zona de cobertura: locales que atiende. Vacía = cubre todos. */
  locales: string[];
  turnos: Array<{ tipo: TipoTurnoDespacho; inicio: string; fin: string }>;
  ultimaPosicion: { lat: number; lng: number; en: string } | null;
  /** OTs abiertas (asignada, en curso, pausada, devuelta). */
  carga: number;
}

export interface CandidatoDespacho {
  id: string;
  especialidad: boolean;
  cobertura: 'local' | 'toda' | 'fuera';
  turno: TipoTurnoDespacho | null;
  distanciaM: number | null;
  carga: number;
  puntaje: number;
  apto: boolean;
}

const PRIORIDAD_TURNO: Record<TipoTurnoDespacho, number> = {
  vacaciones: 1, licencia: 2, guardia_activa: 3, trabajo: 4, guardia_pasiva: 5, franco: 6,
};
const PUNTOS_TURNO: Partial<Record<TipoTurnoDespacho, number>> = { guardia_activa: 30, trabajo: 25, guardia_pasiva: 10 };
const POSICION_VALIDA_MS = 12 * 3600_000;

/**
 * Ordena a los técnicos para una OT. Apto: especialidad (si la OT tiene), local dentro de su zona, no ausente y,
 * si es inmediata y la empresa carga turnos, de turno o de guardia ahora.
 */
export function candidatosDespacho(
  tecnicos: TecnicoDespacho[],
  ot: { localId: string; areaId: string | null; atencion: Atencion; momento: Date; local: { lat: number; lng: number } | null },
  usaTurnos: boolean,
  ahora: Date = new Date(),
): CandidatoDespacho[] {
  const m = ot.momento.getTime();
  return tecnicos
    .map((t): CandidatoDespacho => {
      const especialidad = !ot.areaId || t.especialidades.includes(ot.areaId);
      const cobertura = t.locales.length === 0 ? 'toda' : t.locales.includes(ot.localId) ? 'local' : 'fuera';
      const turno =
        t.turnos
          .filter((x) => Date.parse(x.inicio) <= m && m < Date.parse(x.fin))
          .sort((a, b) => PRIORIDAD_TURNO[a.tipo] - PRIORIDAD_TURNO[b.tipo])[0]?.tipo ?? null;
      const p = t.ultimaPosicion;
      const distanciaM =
        p && ot.local && ahora.getTime() - Date.parse(p.en) < POSICION_VALIDA_MS
          ? distanciaMetros(p.lat, p.lng, ot.local.lat, ot.local.lng)
          : null;
      const puntaje = (cobertura === 'local' ? 20 : 0) + (turno ? (PUNTOS_TURNO[turno] ?? 0) : 0) - 5 * t.carga;
      const apto =
        especialidad &&
        cobertura !== 'fuera' &&
        !['vacaciones', 'licencia', 'franco'].includes(turno ?? '') &&
        (ot.atencion === 'programada' || !usaTurnos || ['trabajo', 'guardia_activa', 'guardia_pasiva'].includes(turno ?? ''));
      return { id: t.id, especialidad, cobertura, turno, distanciaM, carga: t.carga, puntaje, apto };
    })
    .sort(
      (a, b) =>
        Number(b.apto) - Number(a.apto) ||
        b.puntaje - a.puntaje ||
        (a.distanciaM ?? Infinity) - (b.distanciaM ?? Infinity) ||
        a.carga - b.carga ||
        a.id.localeCompare(b.id),
    );
}
