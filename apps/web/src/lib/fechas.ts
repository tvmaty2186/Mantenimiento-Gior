/**
 * Fechas y horas del panel. Por ahora todas las empresas operan en hora de Argentina (UTC−3, sin horario de verano).
 * Cuando haya empresas en otras zonas, la zona pasa a ser un dato de la empresa.
 */
export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';
const DESFASE = '-03:00';

/** "05/12/2026 14:30" en hora de Argentina (igual en servidor y navegador). */
export function fechaHora(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: ZONA_HORARIA });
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

/** "lun 07/12" */
export function diaCorto(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', {
    weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC',
  });
}

/** "7/12/2026" */
export function diaConAnio(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', { timeZone: 'UTC' });
}

/** "lunes 7 de diciembre" */
export function diaLargo(dia: string): string {
  return new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
}

/** "08:00" en hora de Argentina. */
export function horaDe(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA_HORARIA });
}
