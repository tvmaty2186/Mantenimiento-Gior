/**
 * Feriados nacionales de Argentina (informe de prueba 16/12, ADR 105). Se calculan, sin internet:
 * - Fijos: 1/1, 24/3, 2/4, 1/5, 25/5, 20/6, 9/7, 8/12 y 25/12.
 * - Con Pascua: lunes y martes de Carnaval y Viernes Santo.
 * - Trasladables (Ley 27.399): 17/6, 17/8, 12/10 y 20/11. Si caen martes o miércoles pasan al lunes anterior;
 *   jueves o viernes, al lunes siguiente.
 * Los días puente que decide el Gobierno cada año no están: cambian de un año a otro.
 */
const dos = (n: number) => String(n).padStart(2, '0');
const dia = (a: number, m: number, d: number) => `${a}-${dos(m)}-${dos(d)}`;

/** Domingo de Pascua (cálculo de Meeus/Jones/Butcher). */
function pascua(a: number): Date {
  const x = a % 19, b = Math.floor(a / 100), c = a % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * x + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((x + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), d2 = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(a, mes - 1, d2));
}

const aDia = (f: Date) => dia(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate());
const masDias = (f: Date, n: number) => new Date(f.getTime() + n * 86_400_000);

function trasladable(a: number, m: number, d: number): string {
  const f = new Date(Date.UTC(a, m - 1, d));
  const s = f.getUTCDay(); // 0 domingo … 6 sábado
  if (s === 2 || s === 3) return aDia(masDias(f, 1 - s));
  if (s === 4 || s === 5) return aDia(masDias(f, 8 - s));
  return aDia(f);
}

const cache = new Map<number, Map<string, string>>();

/** Feriados de un año: día "aaaa-mm-dd" → nombre. */
export function feriadosDelAnio(a: number): Map<string, string> {
  const hecho = cache.get(a);
  if (hecho) return hecho;
  const p = pascua(a);
  const lista: Array<[string, string]> = [
    [dia(a, 1, 1), 'Año Nuevo'],
    [aDia(masDias(p, -48)), 'Carnaval'],
    [aDia(masDias(p, -47)), 'Carnaval'],
    [dia(a, 3, 24), 'Día de la Memoria'],
    [dia(a, 4, 2), 'Día de Malvinas'],
    [aDia(masDias(p, -2)), 'Viernes Santo'],
    [dia(a, 5, 1), 'Día del Trabajador'],
    [dia(a, 5, 25), 'Revolución de Mayo'],
    [trasladable(a, 6, 17), 'Paso a la Inmortalidad de Güemes'],
    [dia(a, 6, 20), 'Día de la Bandera'],
    [dia(a, 7, 9), 'Día de la Independencia'],
    [trasladable(a, 8, 17), 'Paso a la Inmortalidad de San Martín'],
    [trasladable(a, 10, 12), 'Día de la Diversidad Cultural'],
    [trasladable(a, 11, 20), 'Día de la Soberanía Nacional'],
    [dia(a, 12, 8), 'Inmaculada Concepción'],
    [dia(a, 12, 25), 'Navidad'],
  ];
  const mapa = new Map<string, string>();
  for (const [d, n] of lista) mapa.set(d, mapa.has(d) ? `${mapa.get(d)} y ${n}` : n);
  cache.set(a, mapa);
  return mapa;
}

/** Nombre del feriado de ese día ("aaaa-mm-dd") o null. */
export function feriado(diaIso: string): string | null {
  const a = Number(diaIso.slice(0, 4));
  if (!Number.isFinite(a)) return null;
  return feriadosDelAnio(a).get(diaIso.slice(0, 10)) ?? null;
}
