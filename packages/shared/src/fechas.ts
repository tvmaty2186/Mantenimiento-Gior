/**
 * Formato de fechas y horas para todo el sistema (ADR 082): siempre dd/mm/aaaa y hora de 24 h (hh:mm),
 * en hora de Argentina (UTC−3, sin horario de verano), sin depender del idioma del navegador ni del celular.
 *
 * Los valores guardados siguen en formato técnico: día "aaaa-mm-dd", hora "hh:mm",
 * fecha y hora "aaaa-mm-ddThh:mm" (como un <input type="datetime-local">) o un instante ISO.
 */
export type TipoFecha = 'fecha' | 'hora' | 'fecha_hora';

const DESFASE_AR_MS = 3 * 3600_000;
const dos = (n: number) => String(n).padStart(2, '0');

/** Partes de un instante en hora de Argentina. */
function partesAr(d: Date) {
  const l = new Date(d.getTime() - DESFASE_AR_MS);
  return { a: l.getUTCFullYear(), m: l.getUTCMonth() + 1, d: l.getUTCDate(), h: l.getUTCHours(), min: l.getUTCMinutes() };
}

const RE_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

function diaValido(a: number, m: number, d: number): boolean {
  if (a < 1900 || a > 2999 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** "07/12/2026". Acepta un día ("2026-12-07"), un instante ISO o un Date (se toma el día de Argentina). */
export function fechaLatina(v: string | Date | null | undefined): string {
  if (!v) return '';
  if (typeof v === 'string') {
    const dia = RE_DIA.exec(v);
    if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  }
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return '';
  const p = partesAr(d);
  return `${dos(p.d)}/${dos(p.m)}/${p.a}`;
}

/** "14:30" (24 h) de un instante, en hora de Argentina. */
export function horaLatina(v: string | Date | null | undefined): string {
  if (!v) return '';
  const d = typeof v === 'string' ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return '';
  const p = partesAr(d);
  return `${dos(p.h)}:${dos(p.min)}`;
}

/** "07/12/2026 14:30" de un instante, en hora de Argentina. */
export function fechaHoraLatina(v: string | Date | null | undefined): string {
  if (!v) return '';
  const f = fechaLatina(v);
  return f ? `${f} ${horaLatina(v)}` : '';
}

/** "07/12 14:30" (sin año) de un instante, en hora de Argentina. */
export function diaMesHoraLatina(v: string | Date | null | undefined): string {
  const t = fechaHoraLatina(v);
  return t ? `${t.slice(0, 5)}${t.slice(10)}` : '';
}

/** Valor técnico ("2026-12-07", "14:30" o "2026-12-07T14:30") → texto para mostrar o editar. */
export function valorALatino(valor: string | null | undefined, tipo: TipoFecha): string {
  if (!valor) return '';
  if (tipo === 'hora') return /^\d{2}:\d{2}/.test(valor) ? valor.slice(0, 5) : valor;
  if (tipo === 'fecha') {
    const dia = RE_DIA.exec(valor.slice(0, 10));
    return dia ? `${dia[3]}/${dia[2]}/${dia[1]}` : valor;
  }
  const l = RE_LOCAL.exec(valor);
  return l ? `${l[3]}/${l[2]}/${l[1]} ${l[4]}:${l[5]}` : valor;
}

/**
 * Texto escrito por la persona → valor técnico. Acepta d/m/aaaa, dd-mm-aaaa, dd.mm.aaaa, hh:mm o h.mm.
 * Vacío → null; incompleto o inválido → undefined.
 */
export function latinoAValor(texto: string, tipo: TipoFecha): string | null | undefined {
  const t = texto.trim();
  if (t === '') return null;
  const n = t.split(/[^\d]+/).filter(Boolean).map(Number);
  const hora = (h?: number, min?: number) =>
    h !== undefined && min !== undefined && h <= 23 && min <= 59 ? `${dos(h)}:${dos(min)}` : undefined;
  if (tipo === 'hora') return n.length === 2 ? hora(n[0], n[1]) : undefined;
  const largoEsperado = tipo === 'fecha' ? 3 : 5;
  if (n.length !== largoEsperado) return undefined;
  const [d, m, a] = n as [number, number, number];
  if (!/\d{4}/.test(t.split(/[^\d]+/).filter(Boolean)[2] ?? '') || !diaValido(a, m, d)) return undefined;
  const dia = `${a}-${dos(m)}-${dos(d)}`;
  if (tipo === 'fecha') return dia;
  const h = hora(n[3], n[4]);
  return h ? `${dia}T${h}` : undefined;
}

const LARGOS: Record<TipoFecha, number[]> = { fecha: [2, 2, 4], hora: [2, 2], fecha_hora: [2, 2, 4, 2, 2] };
const SEPARADORES: Record<TipoFecha, string[]> = { fecha: ['/', '/'], hora: [':'], fecha_hora: ['/', '/', ' ', ':'] };

/**
 * Máscara mientras se escribe: pone sola las barras, el espacio y los dos puntos ("07122026" → "07/12/2026").
 * Respeta un separador escrito a mano ("7/12" queda "7/12") para no obligar a poner el cero.
 */
export function mascaraFecha(texto: string, tipo: TipoFecha): string {
  const largos = LARGOS[tipo];
  const partes: string[] = [''];
  let separadorAlFinal = false;
  for (const c of texto) {
    const i = partes.length - 1;
    if (/\d/.test(c)) {
      if (partes[i]!.length >= largos[i]!) {
        if (partes.length >= largos.length) continue;
        partes.push('');
      }
      partes[partes.length - 1] += c;
      separadorAlFinal = false;
    } else if (partes[i] !== '') {
      if (partes.length >= largos.length) continue;
      partes.push('');
      separadorAlFinal = true;
    }
  }
  // Pasa a la parte siguiente sola cuando la actual se completó (solo se ve el separador si hay algo después).
  while (partes.length > 1 && partes[partes.length - 1] === '') partes.pop();
  const seps = SEPARADORES[tipo];
  let salida = partes.map((p, i) => (i === 0 ? p : `${seps[i - 1]}${p}`)).join('');
  if (separadorAlFinal && partes.length < largos.length) salida += seps[partes.length - 1];
  return salida;
}

/** Texto de ayuda dentro del campo vacío. */
export const FORMATO_FECHA: Record<TipoFecha, string> = { fecha: 'dd/mm/aaaa', hora: 'hh:mm', fecha_hora: 'dd/mm/aaaa hh:mm' };

/**
 * OT con día y sin hora (ADR 133): se guarda a las 00:00 de Argentina. Por eso la lista de horas de
 * "Nueva OT" no ofrece 00:00, y en pantallas, app y exportaciones se muestra solo el día.
 */
export function esSinHora(v: string | Date | null | undefined): boolean {
  return horaLatina(v) === '00:00';
}

/** Hora de una OT programada ("14:30"), o "" si es sin hora (ADR 133). */
export function horaProgramada(v: string | Date | null | undefined): string {
  return esSinHora(v) ? '' : horaLatina(v);
}

/** "07/12/2026 14:30", o "07/12/2026" si la OT es sin hora (ADR 133). */
export function fechaProgramadaLatina(v: string | Date | null | undefined): string {
  if (!v) return '';
  return esSinHora(v) ? fechaLatina(v) : fechaHoraLatina(v);
}

/** Horas para elegir de una lista (cada 15 minutos, de 00:15 a 23:45; 00:00 queda para "sin hora"). */
export const HORAS_PROGRAMADA: readonly string[] = Array.from({ length: 95 }, (_, i) => {
  const m = (i + 1) * 15;
  return `${dos(Math.floor(m / 60))}:${dos(m % 60)}`;
});

/**
 * Día ("aaaa-mm-dd") y hora opcional ("hh:mm") → valor "aaaa-mm-ddThh:mm". Sin hora → 00:00 (ADR 133).
 * Vacío → null; inválido (o hora sin día) → undefined.
 */
export function unirFechaHora(dia: string, hora: string): string | null | undefined {
  const d = dia.trim();
  const h = hora.trim();
  if (!d) return h ? undefined : null;
  const m = RE_DIA.exec(d);
  if (!m || !diaValido(Number(m[1]), Number(m[2]), Number(m[3]))) return undefined;
  if (!h) return `${d}T00:00`;
  const hm = /^(\d{2}):(\d{2})$/.exec(h);
  if (!hm || Number(hm[1]) > 23 || Number(hm[2]) > 59) return undefined;
  return `${d}T${h}`;
}

/** "hoy 14:20", "ayer 18:05" o "22/12/2026 08:05" (en hora de Argentina). */
export function cuandoFue(iso: string, ahora: Date = new Date()): string {
  const dia = fechaLatina(iso);
  if (dia === fechaLatina(ahora)) return `hoy ${horaLatina(iso)}`;
  if (dia === fechaLatina(new Date(ahora.getTime() - 86_400_000))) return `ayer ${horaLatina(iso)}`;
  return fechaHoraLatina(iso);
}
