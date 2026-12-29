import type { Punto, Trazos } from '@gior/shared';
import { aLienzo } from '@gior/shared';

/** "1 par Botines de seguridad (talle 42)": cantidad sin decimales de más, unidad, nombre y observaciones. */
export function textoItem(i: { nombre: string; observaciones?: string | null; cantidad: number; unidad: string }): string {
  const n = Number.isInteger(i.cantidad) ? String(i.cantidad) : String(i.cantidad).replace('.', ',');
  return `${n} ${i.unidad} ${i.nombre}${i.observaciones ? ` (${i.observaciones})` : ''}`;
}

/** Suma un punto tocado en pantalla (lienzo de ancho × alto) al último trazo, ya en el lienzo de 600 × 200. */
export function sumarPunto(trazos: Trazos, x: number, y: number, ancho: number, alto: number, nuevo: boolean): Trazos {
  const p: Punto = aLienzo(x, y, Math.max(1, ancho), Math.max(1, alto));
  if (nuevo || trazos.length === 0) return [...trazos, [p]];
  const ultimo = trazos[trazos.length - 1]!;
  const previo = ultimo[ultimo.length - 1];
  if (previo && previo[0] === p[0] && previo[1] === p[1]) return trazos; // mismo punto: no suma
  return [...trazos.slice(0, -1), [...ultimo, p]];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Si el aviso es de una herramienta que devolví, la asignación para firmar la devolución (ADR 160). */
export function devolucionDeAviso(a: { tipo?: string | null; entidad_id?: string | null } | null | undefined): string | null {
  return a?.tipo === 'herramienta.devuelta' && a.entidad_id && UUID.test(a.entidad_id) ? a.entidad_id : null;
}

/** Si el aviso es de una entrega, su id (para abrir la pantalla de confirmar). */
export function entregaDeAviso(datos: { tipo?: string | null; entidad?: string | null; entidad_id?: string | null; enlace?: string | null } | null | undefined): string | null {
  if (!datos || datos.tipo === 'herramienta.devuelta') return null;
  // Una herramienta prestada o asignada se firma en la misma pantalla (ADR 159).
  if ((datos.entidad === 'entregas_programadas' || datos.entidad === 'asignaciones_herramienta') && datos.entidad_id && UUID.test(datos.entidad_id)) return datos.entidad_id;
  const m = /^\/admin\/entregas\/([^/?#]+)/.exec(datos.enlace ?? '');
  return m && UUID.test(m[1]!) ? m[1]! : null;
}
