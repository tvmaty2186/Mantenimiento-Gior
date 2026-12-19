import type { ItemSolicitud } from './tipos';

/** "2 par Guantes, 1 u Gorra (talle L)" — hasta 3 renglones y "y N más" (igual que la base). */
export function resumenItems(items: Array<Pick<ItemSolicitud, 'cantidad' | 'unidad' | 'descripcion' | 'talle'>>): string {
  const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
  const partes = items.slice(0, 3).map((i) => `${num(i.cantidad)} ${i.unidad} ${i.descripcion}${i.talle ? ` (talle ${i.talle})` : ''}`);
  return partes.join(', ') + (items.length > 3 ? ` y ${items.length - 3} más` : '');
}
