import { textos } from '@gior/ui/textos';
import type { PedidoDeOt } from '@/lib/pedido';

const R = textos.reporte as Record<string, string>;

/** Textos de lo que contó el local (ADR 137 y 138): peligros, qué pasa y horario para ir; null si no lo contó. */
export function textosPedido(
  p: Pick<PedidoDeOt, 'peligros' | 'sintomas' | 'horario' | 'horarioDetalle'> & Partial<Pick<PedidoDeOt, 'funciona' | 'afectaVenta' | 'desde'>>,
) {
  const peligros = p.peligros.map((x) => R[`peligro_${x}`] ?? x).join(', ');
  const quePasa = p.sintomas.map((x) => R[`sintoma_${x}`] ?? x).join(', ');
  const horario = p.horario === 'otro' ? p.horarioDetalle : p.horario ? (R[`horario_${p.horario}`] ?? legible(p.horario)) : null;
  // Un valor que no está en los textos no se muestra crudo ("a_medias"): se pasa a palabras (ADR 180).
  const opcion = (prefijo: string, v: string | null | undefined) => (v ? (R[`${prefijo}_${v}`] ?? legible(v)) : null);
  return {
    peligros: peligros || null,
    quePasa: quePasa || null,
    horario: horario || null,
    // ADR 138: lo mismo que muestra el panel en "Lo que contó el local".
    funciona: opcion('funciona', p.funciona),
    afecta: opcion('afecta', p.afectaVenta),
    desde: opcion('desde', p.desde),
  };
}

/** "a_medias" → "A medias": para un valor de la base que todavía no tiene texto. */
export function legible(v: string): string {
  const t = v.replace(/_/g, ' ').trim();
  return t ? t[0]!.toUpperCase() + t.slice(1) : t;
}

/**
 * Lo que contó el local en una línea (ADR 180): "No calienta · Funciona: a medias · Afecta la venta: un poco ·
 * Desde: ayer". Lo que no contó no aparece.
 */
export function resumenPedido(t: ReturnType<typeof textosPedido>): string {
  const min = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  return [
    t.quePasa,
    t.funciona ? `${R.funciona!.replace(/[¿?]/g, '')}: ${min(t.funciona)}` : null,
    t.afecta ? `${R.afectaVenta!.replace(/[¿?]/g, '')}: ${min(t.afecta)}` : null,
    t.desde ? `${R.desde!.replace(/[¿?]/g, '')}: ${min(t.desde)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "tel:+541145678901" para llamar al contacto del local. */
export function enlaceTelefono(telefono: string): string {
  return `tel:${telefono.replace(/[^\d+]/g, '')}`;
}
