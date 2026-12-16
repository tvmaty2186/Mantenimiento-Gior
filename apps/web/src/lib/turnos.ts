import { TIPO_TURNO } from '@/componentes/estados';
import type { Turno } from '@/lib/datos/tipos';
import { diaCorto, diaDe, horaDe, inicioDia, sumarDias } from './fechas';
import { feriado } from '@gior/shared';

/** "08:00–16:00", o con días si cruza la medianoche: "sáb 12/12 08:00 – lun 14/12 08:00". Días completos: "sáb 12/12 – dom 13/12". */
export function horarioTurno(t: Pick<Turno, 'inicio' | 'fin'>): string {
  const di = diaDe(t.inicio);
  const finMenos = new Date(Date.parse(t.fin) - 1).toISOString();
  const df = diaDe(finMenos);
  const hi = horaDe(t.inicio);
  const hf = horaDe(t.fin);
  if (hi === '00:00' && hf === '00:00') return di === df ? diaCorto(di) : `${diaCorto(di)} – ${diaCorto(df)}`;
  if (di === df) return `${hi}–${hf === '00:00' ? '24:00' : hf}`;
  return `${diaCorto(di)} ${hi} – ${diaCorto(diaDe(t.fin))} ${hf}`;
}

/**
 * Para una celda de un día (agenda): el nombre de la ficha si vino de la planilla ("Mañana") y la hora solo si
 * empieza y termina ese día. Un franco o vacaciones de día completo no repite la fecha de la columna (informe del 15/12).
 */
export function resumenTurnoDia(t: Pick<Turno, 'inicio' | 'fin' | 'tipo'>, nombreFicha?: string | null): string {
  const nombre = nombreFicha || TIPO_TURNO[t.tipo].texto;
  const di = diaDe(t.inicio);
  const df = diaDe(new Date(Date.parse(t.fin) - 1).toISOString());
  const hi = horaDe(t.inicio);
  const hf = horaDe(t.fin);
  if (hi === '00:00' && hf === '00:00') return nombre;
  if (di === df) return `${nombre} ${hi}–${hf === '00:00' ? '24:00' : hf}`;
  return `${nombre} ${hi} – ${hf}`;
}

/** "Trabajo 08:00–16:00" */
export const resumenTurno = (t: Turno) => `${TIPO_TURNO[t.tipo].texto} ${horarioTurno(t)}`;

/** ¿El turno toca ese día (hora de Argentina)? */
export function tocaDia(t: Pick<Turno, 'inicio' | 'fin'>, dia: string): boolean {
  return Date.parse(t.inicio) < Date.parse(inicioDia(sumarDias(dia, 1))) && Date.parse(t.fin) > Date.parse(inicioDia(dia));
}

export const esGuardia = (t: Pick<Turno, 'tipo'>) => t.tipo === 'guardia_activa' || t.tipo === 'guardia_pasiva';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const INICIAL_DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export const esMes = (v: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** "Diciembre 2026" a partir de "2026-12". */
export function nombreMes(mes: string): string {
  const a = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  return `${MESES[m - 1] ?? ''} ${a}`;
}

/** Días ("AAAA-MM-DD") del mes "AAAA-MM". */
export function diasDelMes(mes: string): string[] {
  const a = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  const cantidad = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: cantidad }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
}

/** Mes anterior o siguiente: sumarMes("2026-12", 1) = "2027-01". */
export function sumarMes(mes: string, n: number): string {
  const a = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Inicial del día de la semana ("L", "M"...), si es sábado o domingo y el feriado nacional, si hay (ADR 105). */
export function inicialDia(dia: string): { inicial: string; finDeSemana: boolean; feriado: string | null } {
  const dow = new Date(`${dia}T00:00:00Z`).getUTCDay();
  return { inicial: INICIAL_DIA[dow] ?? '', finDeSemana: dow === 0 || dow === 6, feriado: feriado(dia) };
}

/** Horario de una ficha: "08:00 a 17:00" o "Todo el día". */
export function textoHorarioFicha(f: { horaDesde: string | null; horaHasta: string | null }): string {
  return f.horaDesde && f.horaHasta ? `${f.horaDesde.slice(0, 5)} a ${f.horaHasta.slice(0, 5)}` : 'Todo el día';
}

/** Color de letra (blanco o negro) que mejor se lee sobre el color de la ficha. */
export function letraSobre(color: string): '#ffffff' | '#000000' {
  const canal = (i: number) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
  return (1.05) / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#000000';
}
