import { diaDe, esDia, inicioDia, sumarDias } from '@/lib/fechas';

/** Período de un reporte (días de Argentina, ambos incluidos). Por defecto, los últimos 30 días. */
export function leerPeriodo(q: { desde?: string | undefined; hasta?: string | undefined }, diasPorDefecto = 30, ahora = new Date()) {
  const hoy = diaDe(ahora);
  const hasta = q.hasta && esDia(q.hasta) ? q.hasta : hoy;
  const desde = q.desde && esDia(q.desde) ? q.desde : sumarDias(hasta, -(diasPorDefecto - 1));
  // Una fecha escrita mal no se ignora callada: se avisa (prueba con usuario inexperto).
  const invalida = (!!q.desde && !esDia(q.desde)) || (!!q.hasta && !esDia(q.hasta));
  return { desde, hasta, invertidas: desde > hasta, invalida, desdeIso: inicioDia(desde), hastaIso: inicioDia(sumarDias(hasta, 1)) };
}

/** Atajos de período: este mes, el mes pasado y los últimos 30 días (días de Argentina). */
export function atajosPeriodo(ahora = new Date()): Array<{ clave: 'esteMes' | 'mesPasado' | 'ultimos30'; desde: string; hasta: string }> {
  const hoy = diaDe(ahora);
  const inicioMes = `${hoy.slice(0, 8)}01`;
  const finMesPasado = sumarDias(inicioMes, -1);
  return [
    { clave: 'esteMes', desde: inicioMes, hasta: hoy },
    { clave: 'mesPasado', desde: `${finMesPasado.slice(0, 8)}01`, hasta: finMesPasado },
    { clave: 'ultimos30', desde: sumarDias(hoy, -29), hasta: hoy },
  ];
}
