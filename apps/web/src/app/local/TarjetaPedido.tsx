import Link from '@/componentes/Enlace';
import { ChevronRight } from 'lucide-react';
import { Insignia } from '@gior/ui';
import type { TicketResumen } from '@/lib/datos';
import { ESTADO_TICKET, codigoTicket } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';

/** Un pedido del local en una tarjeta grande y fácil de tocar. */
export function TarjetaPedido({ ticket, variosLocales }: { ticket: TicketResumen; variosLocales: boolean }) {
  return (
    <li>
      <Link href={`/local/tickets/${ticket.id}`} className="hoja flex items-center gap-3 p-4 hover:bg-superficie-2">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-semibold [overflow-wrap:anywhere]">{ticket.titulo}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-texto-2">
            <Insignia tono={ESTADO_TICKET[ticket.estado].tono}>{ESTADO_TICKET[ticket.estado].texto}</Insignia>
            <span className="numeros">{codigoTicket(ticket.numero)}</span>
            <span className="numeros">{fechaHora(ticket.creadoEn)}</span>
            {variosLocales ? <span>{ticket.localNombre}</span> : null}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
      </Link>
    </li>
  );
}
