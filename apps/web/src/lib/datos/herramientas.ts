import type { ACargoTecnico, HerramientaResumen } from './tipos';
import { diaDe, sumarDias } from '../fechas';

/** Días antes del vencimiento en que la reposición se marca como próxima. */
export const AVISO_REPOSICION_DIAS = 15;

/** Día (hora argentina) en que toca reponer lo entregado; null si el artículo no tiene plazo. */
export function reponerEl(fecha: string, dias: number | null): string | null {
  return dias && dias > 0 ? sumarDias(diaDe(fecha), dias) : null;
}

/** 'vencido' desde el día de reposición, 'pronto' en los 15 días previos. */
export function estadoReposicion(reponer: string | null, hoy: string): 'vencido' | 'pronto' | null {
  if (!reponer) return null;
  if (reponer <= hoy) return 'vencido';
  return reponer <= sumarDias(hoy, AVISO_REPOSICION_DIAS) ? 'pronto' : null;
}

/** ¿El préstamo ya pasó su fecha de devolución? */
export function prestamoVencido(h: Pick<HerramientaResumen, 'tenencia'>, ahora = Date.now()): boolean {
  return !!h.tenencia?.vence && new Date(h.tenencia.vence).getTime() <= ahora;
}

/** Técnicos por nombre; dentro de cada uno, primero los préstamos vencidos y después por código. */
export function ordenarACargo(lista: ACargoTecnico[]): ACargoTecnico[] {
  for (const t of lista) {
    t.herramientas.sort((a, b) => Number(prestamoVencido(b)) - Number(prestamoVencido(a)) || a.codigo.localeCompare(b.codigo, 'es'));
    t.recibido.sort((a, b) => b.fecha.localeCompare(a.fecha));
    // Solo cuenta la última entrega de cada artículo: lo anterior ya se repuso.
    const vistos = new Set<string>();
    for (const r of t.recibido) {
      const clave = r.nombre.toLocaleLowerCase('es');
      if (vistos.has(clave)) r.reponerEl = null;
      vistos.add(clave);
    }
  }
  return lista.sort((a, b) => a.tecnicoNombre.localeCompare(b.tecnicoNombre, 'es'));
}

/**
 * Orden de los pasos de una misma asignación, para desempatar movimientos con la misma hora del servidor
 * (la entrega y la firma en el mostrador quedan en la misma transacción – ADR 184).
 */
export function ordenMovimiento(tipo: string): number {
  return ['entrega', 'recepcion', 'rechazo', 'extension', 'devolucion', 'firma_devolucion', 'objecion_devolucion', 'devolucion_anulada', 'estado', 'traslado'].indexOf(tipo);
}
