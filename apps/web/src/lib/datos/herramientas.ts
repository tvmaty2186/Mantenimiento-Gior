import type { ACargoTecnico, HerramientaResumen } from './tipos';

/** ¿El préstamo ya pasó su fecha de devolución? */
export function prestamoVencido(h: Pick<HerramientaResumen, 'tenencia'>, ahora = Date.now()): boolean {
  return !!h.tenencia?.vence && new Date(h.tenencia.vence).getTime() <= ahora;
}

/** Técnicos por nombre; dentro de cada uno, primero los préstamos vencidos y después por código. */
export function ordenarACargo(lista: ACargoTecnico[]): ACargoTecnico[] {
  for (const t of lista) {
    t.herramientas.sort((a, b) => Number(prestamoVencido(b)) - Number(prestamoVencido(a)) || a.codigo.localeCompare(b.codigo, 'es'));
    t.recibido.sort((a, b) => b.fecha.localeCompare(a.fecha));
  }
  return lista.sort((a, b) => a.tecnicoNombre.localeCompare(b.tecnicoNombre, 'es'));
}
