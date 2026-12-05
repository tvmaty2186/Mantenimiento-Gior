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
