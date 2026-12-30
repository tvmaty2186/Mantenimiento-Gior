import { Insignia, textos } from '@gior/ui';
import type { EstadoEquipo } from '@/lib/datos';
import { ESTADO_EQUIPO } from '@/componentes/estados';

/**
 * Estado del equipo en el portal (ADR 181): si tiene un pedido abierto y la ficha dice que anda, dice "Con pedido
 * abierto" (lo que contó el local manda); si la ficha ya dice que tiene falla, queda eso.
 */
export function EstadoEquipoPortal({ estado, conPedido }: { estado: EstadoEquipo; conPedido: boolean }) {
  if (conPedido && estado === 'operativo') return <Insignia tono="alerta">{textos.portal.conPedidoAbierto}</Insignia>;
  return <Insignia tono={ESTADO_EQUIPO[estado].tono}>{ESTADO_EQUIPO[estado].texto}</Insignia>;
}
