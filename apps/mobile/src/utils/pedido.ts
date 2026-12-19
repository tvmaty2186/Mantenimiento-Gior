import { textos } from '@gior/ui/textos';
import type { PedidoDeOt } from '@/lib/pedido';

const R = textos.reporte as Record<string, string>;

/** Textos de lo que contó el local (ADR 137 y 138): peligros, qué pasa y horario para ir; null si no lo contó. */
export function textosPedido(
  p: Pick<PedidoDeOt, 'peligros' | 'sintomas' | 'horario' | 'horarioDetalle'> & Partial<Pick<PedidoDeOt, 'funciona' | 'afectaVenta' | 'desde'>>,
) {
  const peligros = p.peligros.map((x) => R[`peligro_${x}`] ?? x).join(', ');
  const quePasa = p.sintomas.map((x) => R[`sintoma_${x}`] ?? x).join(', ');
  const horario = p.horario === 'otro' ? p.horarioDetalle : p.horario ? (R[`horario_${p.horario}`] ?? p.horario) : null;
  const opcion = (prefijo: string, v: string | null | undefined) => (v ? (R[`${prefijo}_${v}`] ?? v) : null);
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

/** "tel:+541145678901" para llamar al contacto del local. */
export function enlaceTelefono(telefono: string): string {
  return `tel:${telefono.replace(/[^\d+]/g, '')}`;
}
