'use client';

import { useState } from 'react';
import { ListPlus } from 'lucide-react';
import Link from '@/componentes/Enlace';
import { Alerta, Boton, Campo, Desplegable, GrupoBotones, Insignia, textos } from '@gior/ui';
import { ESTADO_TICKET, codigoTicket } from '@/componentes/estados';
import type { EstadoTicket } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { sumarTicketsAOrden, type EstadoAccion } from '../acciones';

/**
 * Tickets que se resuelven en esta OT y, mientras no empezó, "Sumar tickets" del mismo local (ADR 118).
 */
export function TicketsDeLaOt({
  ordenId,
  tickets,
  paraSumar,
}: {
  ordenId: string;
  tickets: Array<{ id: string; numero: number; titulo: string; estado: EstadoTicket }>;
  /** Tickets abiertos del local; vacío = no se puede sumar (sin permiso, OT empezada o no hay). */
  paraSumar: Array<{ id: string; nombre: string }>;
}) {
  const envio = useEnvio<EstadoAccion>(sumarTicketsAOrden, {});
  const [abierto, setAbierto] = useState(false);
  const [elegidos, setElegidos] = useState<string[]>([]);
  return (
    <section aria-labelledby="tickets-de-la-ot" className="hoja flex flex-col gap-3 p-5">
      <h2 id="tickets-de-la-ot" className="text-xl font-semibold">{textos.titulos.ticketsDeLaOt}</h2>
      {tickets.length > 0 ? (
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
      ) : null}
      {paraSumar.length === 0 ? null : abierto ? (
        <form onSubmit={envio.enviar} noValidate className="flex flex-col gap-4">
          {envio.estado.mensaje ? <Alerta tono="peligro">{envio.estado.mensaje}</Alerta> : null}
          <input type="hidden" name="id" value={ordenId} />
          <Campo
            etiqueta={textos.etiquetas.ticketsParaSumar}
            ayuda={textos.ayudas.sumarTicketsOt}
            error={envio.estado.errores?.tickets}
            className="max-w-xl"
          >
            <Desplegable name="tickets" multiple opciones={paraSumar} valor={elegidos} alCambiar={setElegidos} />
          </Campo>
          <GrupoBotones alinear="inicio">
            <Boton type="submit" icono={<ListPlus className="size-5" />} cargando={envio.enviando}>
              {textos.botones.sumarAOt}
            </Boton>
            <Boton type="button" variante="terciario" onClick={() => setAbierto(false)} disabled={envio.enviando}>
              {textos.botones.cancelar}
            </Boton>
          </GrupoBotones>
        </form>
      ) : (
        <GrupoBotones alinear="inicio">
          <Boton type="button" variante="secundario" icono={<ListPlus className="size-5" />} onClick={() => setAbierto(true)}>
            {textos.botones.sumarTickets}
          </Boton>
        </GrupoBotones>
      )}
    </section>
  );
}
