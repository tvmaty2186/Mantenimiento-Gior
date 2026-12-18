import Link from '@/componentes/Enlace';
import { Insignia, textos } from '@gior/ui';
import { ESTADO_TICKET, codigoTicket } from '@/componentes/estados';
import type { TicketRelevado } from '@/lib/datos';

/** Tickets que salieron de una recorrida enviada (ADR 114): uno por tarea y por equipo que no anda. */
export function TicketsGenerados({ tickets }: { tickets: TicketRelevado[] }) {
  return (
    <section aria-labelledby="tickets-generados" className="hoja flex flex-col gap-3 p-5">
      <h2 id="tickets-generados" className="text-xl font-semibold">{textos.titulos.ticketsGenerados}</h2>
      <p className="text-texto-2">{textos.mensajes.ticketsGenerados}</p>
      <ul className="flex flex-col gap-2">
        {tickets.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link href={`/admin/tickets/${t.id}`} className="text-marca underline underline-offset-4 [overflow-wrap:anywhere]">
              {codigoTicket(t.numero)} · {t.titulo}
            </Link>
            <Insignia tono={ESTADO_TICKET[t.estado].tono}>{ESTADO_TICKET[t.estado].texto}</Insignia>
          </li>
        ))}
      </ul>
    </section>
  );
}
