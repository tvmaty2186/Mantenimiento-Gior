import Link from '@/componentes/Enlace';
import { ChevronRight } from 'lucide-react';
import { textos } from '@gior/ui';
import { codigoTicket } from '@/componentes/estados';
import { EtiquetaTipo } from '@/componentes/tickets/TipoTicket';
import { fechaHora } from '@/lib/fechas';
import type { PedidoPortal } from './portal';
import { CirculoEstado, EtiquetaEstado } from './EstadoPedido';

/**
 * Un pedido del local en una tarjeta grande y fácil de tocar (ADR 181): qué pidió, y bien visible qué está pasando
 * (quién va y cuándo, o qué falta). El estado en palabras simples; fecha y código al final, chicos.
 */
export function TarjetaPedido({ pedido, variosLocales = false, ancla = '' }: { pedido: PedidoPortal; variosLocales?: boolean; ancla?: string }) {
  const { ticket, estado } = pedido;
  return (
    <li>
      <Link href={`/local/tickets/${ticket.id}${ancla}`} className="hoja flex items-start gap-3 p-4 hover:bg-superficie-2">
        <CirculoEstado estado={estado.estado} ocultarEnChico />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="font-semibold leading-snug [overflow-wrap:anywhere]">{ticket.titulo}</span>
          <span className="text-lg font-semibold leading-snug text-texto [overflow-wrap:anywhere]" data-prueba="proximo">
            {estado.proximo}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-texto-2">
            <EtiquetaEstado estado={estado.estado} />
            {ticket.tipo === 'tecnico' ? <EtiquetaTipo tipo="tecnico" texto={textos.problemas.portalEtiqueta} /> : null}
            <span className="numeros">{fechaHora(ticket.creadoEn)}</span>
            {variosLocales ? <span>{ticket.localNombre}</span> : null}
            <span className="numeros">{codigoTicket(ticket.numero)}</span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="mt-2 size-5 shrink-0 text-texto-2" />
      </Link>
    </li>
  );
}
