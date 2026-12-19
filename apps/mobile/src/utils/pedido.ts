import { textos } from '@gior/ui/textos';
import type { PedidoDeOt } from '@/lib/pedido';

const R = textos.reporte as Record<string, string>;

/** Textos de lo que mandó el local (ADR 137): peligros, qué pasa y horario para ir; null si no lo contó. */
export function textosPedido(p: Pick<PedidoDeOt, 'peligros' | 'sintomas' | 'horario' | 'horarioDetalle'>) {
  const peligros = p.peligros.map((x) => R[`peligro_${x}`] ?? x).join(', ');
  const quePasa = p.sintomas.map((x) => R[`sintoma_${x}`] ?? x).join(', ');
  const horario = p.horario === 'otro' ? p.horarioDetalle : p.horario ? (R[`horario_${p.horario}`] ?? p.horario) : null;
  return { peligros: peligros || null, quePasa: quePasa || null, horario: horario || null };
}

/** "tel:+541145678901" para llamar al contacto del local. */
export function enlaceTelefono(telefono: string): string {
  return `tel:${telefono.replace(/[^\d+]/g, '')}`;
}
