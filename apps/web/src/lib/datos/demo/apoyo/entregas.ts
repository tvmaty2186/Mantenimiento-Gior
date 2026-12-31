import 'server-only';
import type { ItemEntrega } from '@/lib/datos/tipos';
import { estado } from '../estado';

export const saldoDemo = (articuloId: string, depositoId?: string) =>
  estado().movimientos
    .filter((m) => m.articuloId === articuloId && (!depositoId || m.depositoId === depositoId))
    .reduce((t, m) => Math.round((t + m.cantidad) * 100) / 100, 0);

/** Igual que privado.items_entrega + resumen_items de la base. */
export function itemsVista(items: ItemEntrega[]) {
  return items.map((i) => {
    const a = i.articuloId ? estado().articulos.get(i.articuloId) : undefined;
    return { ...i, nombre: a?.nombre ?? i.descripcion ?? '', codigo: a?.codigo ?? null, unidad: a?.unidad ?? 'u', categoria: a?.categoria ?? i.categoria };
  });
}
export function resumenItems(items: ItemEntrega[]) {
  const v = itemsVista(items);
  return v.slice(0, 3).map((i) => `${i.cantidad.toLocaleString('es-AR')} ${i.unidad} ${i.nombre}`).join(', ') + (v.length > 3 ? ` y ${v.length - 3} más` : '');
}

/** Stock en pañol y depósitos (sin las cajas de los técnicos), menos lo reservado para solicitudes (ADR 096). */
export const disponibleDemo = (articuloId: string) =>
  [...estado().depositos.values()].filter((d) => d.activo && d.tipo !== 'movil_tecnico').reduce((t, d) => t + saldoDemo(articuloId, d.id), 0)
  - estado().reservas.filter((r) => r.articuloId === articuloId && !r.liberada).reduce((t, r) => t + r.cantidad, 0);

export const usaStockDemo = (empresaId: string) => estado().empresas.find((x) => x.id === empresaId)?.usaStock ?? false;
