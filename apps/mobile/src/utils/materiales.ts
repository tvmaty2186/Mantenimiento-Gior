import { textos } from '@gior/ui/textos';
import type { Tono } from '@/theme';

/** Lo que el técnico puede pedir desde la app (mismas categorías que el panel, ADR 035). */
export const CATEGORIAS = [
  { id: 'repuesto', texto: 'Repuesto' },
  { id: 'insumo', texto: 'Insumo' },
  { id: 'herramienta', texto: 'Herramienta' },
  { id: 'epp', texto: 'EPP' },
  { id: 'ropa', texto: 'Ropa de trabajo' },
] as const;
export type CategoriaPedido = (typeof CATEGORIAS)[number]['id'];

export type EstadoSolicitud = 'nueva' | 'en_compras' | 'en_panol' | 'para_retirar' | 'entregada' | 'rechazada' | 'cancelada';

export const ESTADO_SOLICITUD: Record<EstadoSolicitud, { tono: Tono; texto: string }> = {
  nueva: { tono: 'info', texto: textos.estados.nueva },
  en_panol: { tono: 'alerta', texto: textos.pedidos.enPreparacion },
  en_compras: { tono: 'alerta', texto: textos.estados.enCompras },
  // Listo: en verde, como en los avisos (ADR 180).
  para_retirar: { tono: 'exito', texto: textos.estados.paraRetirar },
  entregada: { tono: 'exito', texto: textos.estados.entregada },
  rechazada: { tono: 'peligro', texto: textos.estados.solRechazada },
  cancelada: { tono: 'neutro', texto: textos.estados.cancelada },
};

/** Renglón de un pedido con lo que ya le dieron (ADR 129). */
export interface RenglonSolicitudApp {
  descripcion: string;
  /** Lo que se aclaró al pedir (ADR 167). */
  observaciones?: string | null;
  unidad: string;
  cantidad: number;
  entregada: number;
  enCamino: number;
}

const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** "2 u · Cinta aisladora" */
export function textoRenglon(i: RenglonSolicitudApp): string {
  return `${num(i.cantidad)} ${i.unidad} · ${i.descripcion}`;
}

/**
 * Lo entregado, lo que está en camino y lo que falta, solo si ya empezaron a entregarlo y no está todo:
 * "Te dieron 4 · Para retirar 2 · Falta 4". null si no hay nada que contar.
 */
export function progresoRenglon(i: RenglonSolicitudApp): string | null {
  if (i.entregada + i.enCamino <= 0) return null;
  const falta = Math.max(0, Math.round((i.cantidad - i.entregada - i.enCamino) * 100) / 100);
  if (falta === 0 && i.enCamino === 0) return null;
  const partes: string[] = [];
  if (i.entregada > 0) partes.push(`${textos.estados.teDieron} ${num(i.entregada)}`);
  if (i.enCamino > 0) partes.push(`${textos.estados.enCaminoApp} ${num(i.enCamino)}`);
  if (falta > 0) partes.push(`${textos.estados.faltaApp} ${num(falta)}`);
  return partes.join(' · ');
}

/** SOL-000001, igual que el panel. */
export function codigoSolicitud(numero: number): string {
  return `SOL-${String(numero).padStart(6, '0')}`;
}

export interface RenglonPedido {
  articuloId: string | null;
  descripcion: string;
  /** Aclaración opcional, con o sin artículo (ADR 167). */
  observaciones: string;
  cantidad: string;
  /** Unidad de un renglón sin artículo (ADR 189); con artículo manda la del artículo. Sin unidad, "u". */
  unidad?: string;
}

/** Valida los renglones y los deja listos para la base; devuelve el error a mostrar si hay. */
export function prepararRenglones(
  renglones: RenglonPedido[],
): { ok: true; items: Array<{ articulo_id: string | null; descripcion: string | null; observaciones: string | null; cantidad: number; unidad: string | null; talle: null }> } | { ok: false; mensaje: string } {
  const usados = renglones.filter((r) => r.articuloId || r.descripcion.trim() || r.observaciones.trim() || r.cantidad.trim());
  if (usados.length === 0) return { ok: false, mensaje: textos.mensajes.elegiArticulo };
  const items = [];
  for (const r of usados) {
    if (!r.articuloId && !r.descripcion.trim()) return { ok: false, mensaje: textos.mensajes.elegiArticulo };
    const cantidad = Number(r.cantidad.replace(',', '.'));
    if (!Number.isFinite(cantidad) || cantidad <= 0) return { ok: false, mensaje: 'La cantidad tiene que ser mayor que cero.' };
    items.push({ articulo_id: r.articuloId, descripcion: r.articuloId ? null : r.descripcion.trim().slice(0, 120), observaciones: r.observaciones.trim().slice(0, 120) || null, cantidad, unidad: r.articuloId ? null : r.unidad?.trim().slice(0, 12) || 'u', talle: null });
  }
  if (items.length > 30) return { ok: false, mensaje: 'Cargá entre 1 y 30 renglones.' };
  return { ok: true, items };
}

/** Enlace para abrir el GPS (Google Maps) con el local como destino: por coordenadas o, si no, por dirección. */
export function urlComoLlegar(lugar: { lat: number | null; lng: number | null; direccion: string | null }): string | null {
  if (lugar.lat !== null && lugar.lng !== null) return `https://www.google.com/maps/dir/?api=1&destination=${lugar.lat},${lugar.lng}`;
  if (lugar.direccion?.trim()) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lugar.direccion.trim())}`;
  return null;
}

/** Día de hoy (AAAA-MM-DD) en hora argentina. */
export function hoyArgentina(ahora = new Date()): string {
  return ahora.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
}

/** Ropa o EPP: 'vencido' desde el día de reposición, 'pronto' en los 15 días previos (RF-STK-09). */
export function estadoReposicion(reponerEl: string | null, hoy: string): 'vencido' | 'pronto' | null {
  if (!reponerEl) return null;
  if (reponerEl <= hoy) return 'vencido';
  const limite = new Date(`${hoy}T12:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + 15);
  return reponerEl <= limite.toISOString().slice(0, 10) ? 'pronto' : null;
}

/** "07/12/2026" (dd/mm/aaaa, ADR 082) a partir de AAAA-MM-DD. */
export function diaConAnio(dia: string): string {
  const [a, m, d] = dia.split('-');
  return `${d}/${m}/${a}`;
}

/** Días que se ofrecen para pedir más plazo (ADR 193). */
export const DIAS_DE_MAS = [1, 3, 7, 15] as const;

/** El día que queda al pedir `dias` más: desde el que vencía o, si ya venció, desde hoy. */
export function sumarPlazo(devolverAntes: string, dias: number, ahora = new Date()): string {
  const vence = hoyArgentina(new Date(devolverAntes));
  const hoy = hoyArgentina(ahora);
  return new Date(Date.parse(`${vence > hoy ? vence : hoy}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Número del pedido que se está armando (ADR 192) y lo que decía cuando se mandó. */
export interface IntentoPedido {
  operacion: string;
  contenido: string;
}

/** Tocar Enviar otra vez con lo mismo repite el número (no se duplica); si se cambió algo, es otro pedido. */
export function intentoDePedido(previo: IntentoPedido | null, datos: unknown, nuevoId: () => string): IntentoPedido {
  const contenido = JSON.stringify(datos);
  return previo?.contenido === contenido ? previo : { operacion: nuevoId(), contenido };
}
