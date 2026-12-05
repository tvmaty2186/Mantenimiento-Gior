import { TIPO_TURNO } from '@/componentes/estados';
import type { Turno } from '@/lib/datos/tipos';
import { diaCorto, diaDe, horaDe, inicioDia, sumarDias } from './fechas';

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

/** "Trabajo 08:00–16:00" */
export const resumenTurno = (t: Turno) => `${TIPO_TURNO[t.tipo].texto} ${horarioTurno(t)}`;

/** ¿El turno toca ese día (hora de Argentina)? */
export function tocaDia(t: Pick<Turno, 'inicio' | 'fin'>, dia: string): boolean {
  return Date.parse(t.inicio) < Date.parse(inicioDia(sumarDias(dia, 1))) && Date.parse(t.fin) > Date.parse(inicioDia(dia));
}

export const esGuardia = (t: Pick<Turno, 'tipo'>) => t.tipo === 'guardia_activa' || t.tipo === 'guardia_pasiva';
