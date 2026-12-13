import type { RepuestoUsado } from './tipos';

/** Un egreso con OT, ya con su local (ADR 076). */
export interface EgresoConOt extends Omit<RepuestoUsado, 'ordenes'> {
  otId: string;
}

/** Suma los egresos por local y artículo; cuenta en cuántas OT distintas se usó. Orden: local, más usado primero. */
export function sumarRepuestos(egresos: EgresoConOt[]): RepuestoUsado[] {
  const grupos = new Map<string, RepuestoUsado & { ots: Set<string> }>();
  for (const e of egresos) {
    const clave = `${e.localId}|${e.articuloId}`;
    const g = grupos.get(clave) ?? { ...e, cantidad: 0, ordenes: 0, ots: new Set<string>() };
    g.cantidad += e.cantidad;
    g.ots.add(e.otId);
    grupos.set(clave, g);
  }
  return [...grupos.values()]
    .map(({ ots, ...g }) => ({ ...g, ordenes: ots.size }))
    .sort((a, b) => a.localNombre.localeCompare(b.localNombre, 'es') || b.cantidad - a.cantidad || a.articuloNombre.localeCompare(b.articuloNombre, 'es'));
}
