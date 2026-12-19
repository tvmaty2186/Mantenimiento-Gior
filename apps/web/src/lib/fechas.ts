import { fechaHoraLatina, fechaLatina, fechaProgramadaLatina, horaLatina, horaProgramada } from '@gior/shared';
import { textos } from '@gior/ui';

/**
 * Fechas y horas del panel. Siempre dd/mm/aaaa y 24 h (ADR 082). Por ahora todas las empresas operan en hora de Argentina (UTC−3, sin horario de verano).
 * Cuando haya empresas en otras zonas, la zona pasa a ser un dato de la empresa.
 */
export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';
const DESFASE = '-03:00';

/** "05/12/2026 14:30" en hora de Argentina (igual en servidor y navegador). */
export function fechaHora(iso: string | null): string {
  return fechaHoraLatina(iso);
}

/** ISO → valor de un <input type="datetime-local"> en hora de Argentina. */
export function aEntradaFechaHora(iso: string | null): string {
  if (!iso) return '';
  const local = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return local.toISOString().slice(0, 16);
}

/** Valor de <input type="datetime-local"> (hora de Argentina) → ISO. Vacío → null; inválido → undefined. */
export function desdeEntradaFechaHora(v: string): string | null | undefined {
  const t = v.trim();
  if (t === '') return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)) return undefined;
  const d = new Date(`${t}:00${DESFASE}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

// ---- Días (texto "AAAA-MM-DD" en hora de Argentina) para agendas y turnos ----

const HORA_MS = 3600_000;
const DIA_MS = 24 * HORA_MS;

/** Día de Argentina de un instante: "2026-12-07". */
export function diaDe(iso: string | Date): string {
  const t = (typeof iso === 'string' ? new Date(iso) : iso).getTime();
  return new Date(t - 3 * HORA_MS).toISOString().slice(0, 10);
}

export const esDia = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime());

/** Instante en que empieza ese día en Argentina (ISO). `hora` opcional "HH:MM". */
export function inicioDia(dia: string, hora = '00:00'): string {
  return new Date(`${dia}T${hora}:00${DESFASE}`).toISOString();
}

export function sumarDias(dia: string, n: number): string {
  return new Date(new Date(`${dia}T00:00:00Z`).getTime() + n * DIA_MS).toISOString().slice(0, 10);
}

/** Lunes de la semana de ese día. */
export function lunesDe(dia: string): string {
  const dow = new Date(`${dia}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return sumarDias(dia, -((dow + 6) % 7));
}

/** "lun 07/12" (armado a mano: según el sistema el navegador ponía "lun 07-12"). */
export function diaCorto(dia: string): string {
  const semana = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
  return `${semana} ${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
}

/** "07/12/2026" */
export function diaConAnio(dia: string): string {
  return fechaLatina(dia);
}

/** "lunes 7 de diciembre" */
export function diaLargo(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
}

/** "08:00" en hora de Argentina. */
export function horaDe(iso: string): string {
  return horaLatina(iso);
}

/** Fecha programada de una OT: "05/12/2026 14:30", o solo "05/12/2026" si es sin hora (ADR 133). */
export function fechaProgramada(iso: string | null): string {
  return fechaProgramadaLatina(iso);
}

/** Hora programada de una OT ("14:30"), o "Sin hora" (ADR 133). */
export function horaOt(iso: string): string {
  return horaProgramada(iso) || textos.etiquetas.sinHora;
}

/** Como `cuandoCorto`, para la fecha programada de una OT: sin hora, solo el día ("Hoy", "15/12"). */
export function cuandoProgramada(iso: string, ahora: Date = new Date()): string {
  return horaProgramada(iso) ? cuandoCorto(iso, ahora) : cuandoCorto(iso, ahora).slice(0, -6);
}

/** "Hoy 17:59" si es de hoy; si no, "15/12 17:59" (informe de prueba 15/12: la hora sola no decía de qué día). */
export function cuandoCorto(iso: string, ahora: Date = new Date()): string {
  const dia = diaDe(iso);
  const hora = horaDe(iso);
  return dia === diaDe(ahora) ? `${textos.botones.hoy} ${hora}` : `${dia.slice(8, 10)}/${dia.slice(5, 7)} ${hora}`;
}
