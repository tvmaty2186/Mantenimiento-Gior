import { diaArgentina } from './inicio';
import { ordenarOrdenes, type OrdenApp } from './ordenes';

/** Una OT del almanaque: la orden y cuándo terminó (si ya está hecha). */
export interface OrdenAlmanaque extends OrdenApp {
  finalizadaEn: string | null;
}

/** El día (AAAA-MM-DD, hora argentina) en que va una OT: el programado; sin fecha, el día que se terminó; si no, ninguno. */
export function diaDeOrden(o: OrdenAlmanaque): string | null {
  const momento = o.programadaPara ?? o.finalizadaEn;
  return momento ? diaArgentina(momento) : null;
}

/** Inicio y fin (exclusivo) de un mes AAAA-MM en hora argentina, para pedir las OT a la base. */
export function rangoMes(mes: string): { desde: string; hasta: string } {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const sig = new Date(Date.UTC(a, m, 1));
  const hasta = `${sig.getUTCFullYear()}-${String(sig.getUTCMonth() + 1).padStart(2, '0')}-01T00:00:00-03:00`;
  return { desde: `${mes}-01T00:00:00-03:00`, hasta };
}

/** Las OT agrupadas por día; las abiertas sin fecha van aparte. Las canceladas no se muestran. */
export function ordenesPorDia(ordenes: OrdenAlmanaque[]): { porDia: Map<string, OrdenAlmanaque[]>; sinFecha: OrdenAlmanaque[] } {
  const porDia = new Map<string, OrdenAlmanaque[]>();
  const sinFecha: OrdenAlmanaque[] = [];
  for (const o of ordenarOrdenes(ordenes.filter((x) => x.estado !== 'cancelada'))) {
    const dia = diaDeOrden(o);
    if (!dia) {
      sinFecha.push(o);
      continue;
    }
    const lista = porDia.get(dia) ?? [];
    lista.push(o);
    porDia.set(dia, lista);
  }
  return { porDia, sinFecha };
}

/** Si el día ya pasó y todas sus OT están hechas: el punto del calendario va en verde. */
export function diaCompleto(ordenes: OrdenAlmanaque[]): boolean {
  return ordenes.length > 0 && ordenes.every((o) => o.estado === 'finalizada' || o.estado === 'validada');
}
