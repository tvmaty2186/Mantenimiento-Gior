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

/**
 * Fechas (AAAA-MM-DD) del plan dentro de un año, agrupadas por mes (0 = enero): para el calendario preventivo
 * anual. Cuenta todas las ocurrencias desde el inicio, generadas o no, igual que `fechaPlan`.
 */
export function fechasDelAnio(plan: { fechaInicio: string; frecuencia: FrecuenciaPlan; cada: number }, anio: number): string[][] {
  const meses: string[][] = Array.from({ length: 12 }, () => []);
  const desde = `${anio}-01-01`;
  const hasta = `${anio}-12-31`;
  if (plan.fechaInicio > hasta || plan.cada < 1) return meses;
  // Salta directo cerca del año pedido para no recorrer años de un plan diario.
  const pasoDias = plan.frecuencia === 'diaria' ? plan.cada : plan.frecuencia === 'semanal' ? 7 * plan.cada : null;
  let n = 0;
  if (pasoDias && plan.fechaInicio < desde) {
    const dias = (Date.parse(desde) - Date.parse(plan.fechaInicio)) / 86_400_000;
    n = Math.max(0, Math.floor(dias / pasoDias) - 1);
  }
  for (let i = 0; i < 2000; i++, n++) {
    const f = fechaPlan(plan.fechaInicio, plan.frecuencia, plan.cada, n);
    if (f > hasta) break;
    if (f >= desde) meses[Number(f.slice(5, 7)) - 1]!.push(f);
  }
  return meses;
}

/** Estados en los que una OT del plan sigue abierta. */
export const ESTADOS_OT_ABIERTA = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'] as const;

/** Una OT del plan, con sus días (AAAA-MM-DD de Argentina). */
export interface OtDePlan {
  estado: string;
  programada: string | null;
  finalizada: string | null;
}

/**
 * Próxima fecha de un plan "desde la realizada" (ADR 075), la misma cuenta que `privado.proxima_realizada()`:
 * si hay una OT abierta, su día; si no, frecuencia × cada después del día en que se hizo la última
 * (o del día programado, si se canceló); sin OT, la primera fecha. Nunca antes de hoy.
 */
export function proximaRealizada(
  plan: { fechaInicio: string; frecuencia: FrecuenciaPlan; cada: number },
  ordenes: OtDePlan[],
  hoy: string,
): string {
  const abiertas = ordenes
    .filter((o) => (ESTADOS_OT_ABIERTA as readonly string[]).includes(o.estado) && o.programada)
    .map((o) => o.programada!)
    .sort();
  if (abiertas.length > 0) return abiertas[0]!;
  const ultima = [...ordenes].sort((a, b) => (b.programada ?? '').localeCompare(a.programada ?? ''))[0];
  if (!ultima) return plan.fechaInicio > hoy ? plan.fechaInicio : hoy;
  const hecha = ultima.estado === 'finalizada' || ultima.estado === 'validada' ? ultima.finalizada : null;
  const base = hecha ?? ultima.programada ?? hoy;
  const proxima = fechaPlan(base, plan.frecuencia, plan.cada, 1);
  return proxima > hoy ? proxima : hoy;
}
