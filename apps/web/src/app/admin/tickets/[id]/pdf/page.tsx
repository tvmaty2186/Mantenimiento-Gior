import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { FichaConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { ESTADO_TICKET, HACE_FALTA_TEXTO, PRIORIDAD_ORDEN, codigoOrden, codigoTicket } from '@/componentes/estados';
import { EtiquetaTipo } from '@/componentes/tickets/TipoTicket';
import { fechaHora } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Ticket en PDF' };

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3 break-inside-avoid-page border-t border-borde pt-4">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-sm text-texto-2">{etiqueta}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/**
 * Ticket para imprimir o guardar como PDF (ADR 053): datos, descripción, fotos, conversación y conformidad.
 * Lo ve quien ve el ticket.
 */
export default async function PaginaTicketPdf({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const ticket = await repo.ticket(empresa.id, id);
  if (!ticket) notFound();
  const [mensajes, archivos, conformidades] = await Promise.all([
    repo.mensajesTicket(empresa.id, id),
    repo.archivos(empresa.id, 'ticket', id),
    ticket.otId ? repo.conformidades(empresa.id, ticket.otId) : Promise.resolve([]),
  ]);
  const fotos = archivos.filter((a) => a.tipoMime.startsWith('image/'));
  const otros = archivos.filter((a) => !a.tipoMime.startsWith('image/'));
  const conformidad = conformidades[0] ?? null;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BotonImprimir />
        <p className="text-sm text-texto-2">{textos.ayudas.ticketPdf}</p>
      </div>

      <article className="hoja flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-4">
            {empresa.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo de la empresa (ADR 040)
              <img src={empresa.logoUrl} alt={`${textos.titulos.logoEmpresa}: ${empresa.nombre}`} className="h-14 w-auto max-w-40 object-contain" />
            ) : null}
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-semibold [overflow-wrap:anywhere]">{empresa.nombre}</p>
              <h1 className="text-2xl font-semibold">{textos.titulos.datosTicket}</h1>
            </div>
          </div>
          <p className="numeros text-sm text-texto-2">
            {textos.etiquetas.emitidoEl} {fechaHora(new Date().toISOString())}
          </p>
        </header>

        <div className="flex flex-col gap-2">
          <p className="text-xl font-semibold [overflow-wrap:anywhere]">
            {codigoTicket(ticket.numero)} · {ticket.titulo}
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <Insignia tono={ESTADO_TICKET[ticket.estado].tono}>{ESTADO_TICKET[ticket.estado].texto}</Insignia>
            <Insignia tono={PRIORIDAD_ORDEN[ticket.urgencia].tono}>{PRIORIDAD_ORDEN[ticket.urgencia].texto}</Insignia>
            {ticket.tipo === 'tecnico' ? <EtiquetaTipo tipo="tecnico" /> : null}
          </p>
        </div>

        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta={textos.etiquetas.local}>{ticket.localNombre}</Dato>
          <Dato etiqueta={textos.etiquetas.equipo}>{ticket.equipoNombre ?? '—'}</Dato>
          <Dato etiqueta={textos.etiquetas.especialidad}>{ticket.areaNombre ?? '—'}</Dato>
          {ticket.haceFalta ? <Dato etiqueta={textos.problemas.haceFalta}>{HACE_FALTA_TEXTO[ticket.haceFalta]}</Dato> : null}
          <Dato etiqueta={ticket.tipo === 'tecnico' ? textos.problemas.loEncontro : textos.etiquetas.creadoPor}>
            {ticket.creadoPorNombre} · {fechaHora(ticket.creadoEn)}
          </Dato>
          {ticket.otNumero !== null ? <Dato etiqueta={textos.etiquetas.ordenTrabajo}>{codigoOrden(ticket.otNumero)}</Dato> : null}
          {ticket.resueltoEn ? <Dato etiqueta={textos.estados.resuelto}>{fechaHora(ticket.resueltoEn)}</Dato> : null}
          {ticket.motivo ? <Dato etiqueta={textos.etiquetas.motivoCambio}>{ticket.motivo}</Dato> : null}
        </dl>

        {ticket.descripcion ? (
          <Bloque titulo={textos.etiquetas.descripcion}>
            <p className="whitespace-pre-line [overflow-wrap:anywhere]">{ticket.descripcion}</p>
          </Bloque>
        ) : null}

        {archivos.length > 0 ? (
          <Bloque titulo={textos.titulos.fotosArchivos}>
            {fotos.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
                {fotos.map((a) => (
                  <li key={a.id} className="flex break-inside-avoid flex-col gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la ruta de archivos. */}
                    <img src={`/admin/archivos/${encodeURIComponent(a.id)}`} alt={a.nombre} className="aspect-[4/3] w-full rounded border border-borde object-cover" />
                    <span className="numeros text-xs text-texto-2">
                      {fechaHora(a.creadoEn)}
                      {a.subidoPorNombre ? ` · ${a.subidoPorNombre}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {otros.length > 0 ? (
              <p className="[overflow-wrap:anywhere]">
                <span className="font-semibold">{textos.etiquetas.otrosArchivos}:</span> {otros.map((a) => a.nombre).join(', ')}
              </p>
            ) : null}
          </Bloque>
        ) : null}

        {mensajes.length > 0 ? (
          <Bloque titulo={textos.titulos.conversacion}>
            <ol className="flex flex-col gap-2">
              {mensajes.map((m) => (
                <li key={m.id} className="break-inside-avoid [overflow-wrap:anywhere]">
                  <p className="text-sm text-texto-2">
                    <span className="font-semibold text-texto">{m.autorNombre}</span> · <span className="numeros">{fechaHora(m.creadoEn)}</span>
                  </p>
                  <p className="whitespace-pre-line">{m.texto}</p>
                </li>
              ))}
            </ol>
          </Bloque>
        ) : null}

        {conformidad ? (
          <Bloque titulo={textos.titulos.conformidad}>
            <FichaConformidad c={conformidad} />
          </Bloque>
        ) : null}
      </article>
    </div>
  );
}
