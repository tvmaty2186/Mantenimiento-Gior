import { esSinHora } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Area, EstadoOrden, Tecnico, TipoTurno } from '@/lib/datos/tipos';

/** Turnos en los que el técnico está disponible para trabajar. */
const DISPONIBLE: readonly TipoTurno[] = ['trabajo', 'guardia_activa', 'guardia_pasiva'];
const MOTIVO_AUSENCIA: Partial<Record<TipoTurno, string>> = {
  vacaciones: textos.etiquetas.deVacaciones,
  licencia: textos.etiquetas.deLicencia,
  franco: textos.etiquetas.deFranco,
};
/** Estados de una OT que todavía ocupan al técnico. */
const ABIERTA: readonly EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

export interface TecnicoSugerido {
  /** Cumple todo: especialidad, local y turno (ADR 058). Va en "Sugeridos"; si no, en "Otros". */
  sugerida: boolean;
  /** Por qué no es el ideal, y cuántas OT abiertas tiene. Vacío si no hay nada que avisar. */
  motivos: string[];
}

export interface ContextoSugerencia {
  orden: { id?: string; areaId: string | null; localId: string; programadaPara?: string | null };
  areas: Array<Pick<Area, 'id' | 'nombre'>>;
  /**
   * Turnos alrededor del momento de la OT. `null`: no se pueden ver o la empresa no carga turnos,
   * y entonces el turno no cuenta (si no, nadie quedaría sugerido).
   */
  turnos: Array<{ usuarioId: string; tipo: TipoTurno; inicio: string; fin: string }> | null;
  /** OT de la empresa, para contar las abiertas de cada técnico. */
  ordenes: Array<{ id: string; estado: EstadoOrden; tecnicoIds: string[] }>;
  ahora?: Date;
  /**
   * Nueva OT (ADR 133): "Sugeridos" = los asignados al local elegido, aunque falte especialidad o turno
   * (el motivo se ve igual). Sin local elegido no hay grupos: van todos, los menos cargados primero.
   */
  preferirLocal?: boolean;
}

export function textoOtAbiertas(n: number): string {
  return n === 1 ? textos.etiquetas.unaOtAbierta : `${n} ${textos.etiquetas.otAbiertas}`;
}

/**
 * Técnicos para asignar una OT, filtro **sugerido** (ADR 058): nadie se quita de la lista.
 * "Sugeridos" = tienen la especialidad de la OT, atienden su local y están de turno ese momento;
 * los demás van en "Otros" con el motivo a la vista. Dentro de cada grupo, primero los menos cargados.
 */
export function sugerirTecnicos(tecnicos: Tecnico[], c: ContextoSugerencia): Array<Tecnico & TecnicoSugerido> {
  const area = c.areas.find((a) => a.id === c.orden.areaId);
  // OT sin hora (ADR 133): se mira el mediodía de ese día para saber quién está de turno.
  const momento = c.orden.programadaPara
    ? new Date(Date.parse(c.orden.programadaPara) + (esSinHora(c.orden.programadaPara) ? 12 * 3600_000 : 0))
    : (c.ahora ?? new Date());
  const usaTurnos = !!c.turnos && c.turnos.length > 0;
  return tecnicos
    .map((t) => {
      const motivos: string[] = [];
      if (area && !t.especialidades.includes(area.id)) motivos.push(`${textos.etiquetas.noTiene} ${area.nombre}`);
      const atiende = !!c.orden.localId && t.locales.includes(c.orden.localId);
      if (c.orden.localId && !atiende) motivos.push(textos.etiquetas.noAtiendeLocal);
      if (usaTurnos) {
        const ahora = c.turnos!.filter(
          (x) => x.usuarioId === t.id && new Date(x.inicio) <= momento && momento < new Date(x.fin),
        );
        const ausencia = ahora.find((x) => MOTIVO_AUSENCIA[x.tipo]);
        if (ausencia) motivos.push(MOTIVO_AUSENCIA[ausencia.tipo]!);
        else if (!ahora.some((x) => DISPONIBLE.includes(x.tipo))) motivos.push(textos.etiquetas.noEstaDeTurno);
      }
      const sugerida = c.preferirLocal ? atiende : motivos.length === 0;
      const abiertas = c.ordenes.filter(
        (o) => o.id !== c.orden.id && ABIERTA.includes(o.estado) && o.tecnicoIds.includes(t.id),
      ).length;
      if (abiertas > 0) motivos.push(textoOtAbiertas(abiertas));
      return { ...t, sugerida, motivos, abiertas, faltas: motivos.length - (abiertas > 0 ? 1 : 0) };
    })
    .sort(
      (a, b) =>
        Number(b.sugerida) - Number(a.sugerida) ||
        a.faltas - b.faltas ||
        a.abiertas - b.abiertas ||
        a.nombre.localeCompare(b.nombre, 'es'),
    )
    .map(({ abiertas: _a, faltas: _f, ...t }) => t);
}
