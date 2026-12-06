import { diaDe, esDia, inicioDia, sumarDias } from '@/lib/fechas';

/** Período de un reporte (días de Argentina, ambos incluidos). Por defecto, los últimos 30 días. */
export function leerPeriodo(q: { desde?: string | undefined; hasta?: string | undefined }, diasPorDefecto = 30) {
  const hoy = diaDe(new Date());
  const hasta = q.hasta && esDia(q.hasta) ? q.hasta : hoy;
  const desde = q.desde && esDia(q.desde) ? q.desde : sumarDias(hasta, -(diasPorDefecto - 1));
  return { desde, hasta, invertidas: desde > hasta, desdeIso: inicioDia(desde), hastaIso: inicioDia(sumarDias(hasta, 1)) };
}
