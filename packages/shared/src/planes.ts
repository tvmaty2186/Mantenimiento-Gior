/**
 * Planes preventivos (ADR 020): regla de fechas compartida por panel, app y pruebas.
 * Es la misma cuenta que `privado.fecha_plan()` en la base: la ocurrencia n se calcula desde el inicio,
 * así que un plan mensual del 31 cae el 28/29 en febrero y vuelve al 31 en marzo (sin corrimiento).
 */

export const FRECUENCIAS_PLAN = ['diaria', 'semanal', 'mensual', 'trimestral', 'semestral', 'anual'] as const;
export type FrecuenciaPlan = (typeof FRECUENCIAS_PLAN)[number];

const MESES: Partial<Record<FrecuenciaPlan, number>> = { mensual: 1, trimestral: 3, semestral: 6, anual: 12 };

/** Fecha (AAAA-MM-DD) de la ocurrencia n (0 = la primera). */
export function fechaPlan(inicio: string, frecuencia: FrecuenciaPlan, cada: number, n: number): string {
  const [a, m, d] = inicio.split('-').map(Number) as [number, number, number];
  const meses = MESES[frecuencia];
  if (meses) {
    const total = m - 1 + meses * cada * n;
    const anio = a + Math.floor(total / 12);
    const mes = ((total % 12) + 12) % 12;
    const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
    return new Date(Date.UTC(anio, mes, Math.min(d, ultimo))).toISOString().slice(0, 10);
  }
  const dias = (frecuencia === 'semanal' ? 7 : 1) * cada * n;
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "Todos los días", "Cada 2 semanas", "Cada 3 meses", "Cada año"… */
export function textoFrecuencia(frecuencia: FrecuenciaPlan, cada: number): string {
  const meses = MESES[frecuencia];
  if (frecuencia === 'anual') return cada === 1 ? 'Cada año' : `Cada ${cada} años`;
  if (meses) {
    const total = meses * cada;
    return total === 1 ? 'Cada mes' : `Cada ${total} meses`;
  }
  if (frecuencia === 'semanal') return cada === 1 ? 'Cada semana' : `Cada ${cada} semanas`;
  return cada === 1 ? 'Todos los días' : `Cada ${cada} días`;
}
