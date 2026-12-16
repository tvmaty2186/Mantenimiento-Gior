import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Info } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, BarraEstados, Insignia, cx, textos } from '@gior/ui';
import { repositorio, type EstadoTicket } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { ESTADO_TICKET, PRIORIDAD_ORDEN, codigoTicket } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { SeccionConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { NuevoMensaje } from '@/app/admin/tickets/Conversacion';
import { AccionesTicket } from '@/app/admin/tickets/AccionesTicket';
import { TrabajoOt } from '@/componentes/portal/TrabajoOt';

export const metadata: Metadata = { title: 'Pedido' };

const FLUJO: EstadoTicket[] = ['abierto', 'en_revision', 'convertido_en_ot', 'resuelto', 'cerrado'];

/** Un pedido visto por el encargado (ADR 068): estado, firma del trabajo, fotos y mensajes. */
export default async function PaginaPedido({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ estado?: string; creado?: string; fotos?: string; conformidad?: string; subido?: string; quitado?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const ticket = await repo.ticket(empresa.id, id);
  if (!ticket) notFound();
  const [mensajes, otConformidad, conformidades, archivos, orden] = await Promise.all([
    repo.mensajesTicket(empresa.id, id),
    ticket.otId ? repo.otParaConformidad(empresa.id, ticket.otId) : Promise.resolve(null),
    ticket.otId ? repo.conformidades(empresa.id, ticket.otId) : Promise.resolve([]),
    repo.archivos(empresa.id, 'ticket', id),
    ticket.otId ? repo.orden(empresa.id, ticket.otId) : Promise.resolve(null),
  ]);

  return (
    <>
      <p>
        <Link href="/local" className="text-marca underline underline-offset-4">
          {textos.titulos.miLocal}
        </Link>
      </p>
      <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{ticket.titulo}</h1>
      {q.creado ? <Alerta tono="exito">{textos.mensajes.ticketCreado}</Alerta> : null}
      {q.estado && q.estado in ESTADO_TICKET ? (
        <Alerta tono="exito">{`${textos.mensajes.ticketQuedo} ${ESTADO_TICKET[q.estado as EstadoTicket].texto}.`}</Alerta>
      ) : null}
      {q.fotos === '0' ? <Alerta tono="alerta">{textos.mensajes.fotosNoSubidas}</Alerta> : null}
      {FLUJO.includes(ticket.estado) ? (
        <BarraEstados
          etiqueta={textos.etiquetas.estadoTicket}
          actual={ticket.estado}
          pasos={FLUJO.map((e) => ({ id: e, texto: ESTADO_TICKET[e].texto }))}
        />
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="hoja flex flex-col gap-2 p-4">
            <p className="flex flex-wrap items-center gap-2">
              <Insignia tono={ESTADO_TICKET[ticket.estado].tono}>{ESTADO_TICKET[ticket.estado].texto}</Insignia>
              <Insignia tono={PRIORIDAD_ORDEN[ticket.urgencia].tono}>{PRIORIDAD_ORDEN[ticket.urgencia].texto}</Insignia>
              <span className="numeros text-texto-2">{codigoTicket(ticket.numero)}</span>
            </p>
            <p className="[overflow-wrap:anywhere]">
              {ticket.localNombre}
              {ticket.equipoNombre ? ` · ${ticket.equipoNombre}` : ''}
            </p>
            <p className="numeros text-sm text-texto-2">{fechaHora(ticket.creadoEn)}</p>
            {ticket.descripcion ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{ticket.descripcion}</p> : null}
            {ticket.motivo ? <p className="text-texto-2 [overflow-wrap:anywhere]">{ticket.motivo}</p> : null}
          </section>

          {ticket.otId && otConformidad ? (
            <SeccionConformidad
              ordenId={ticket.otId}
              ot={otConformidad}
              conformidades={conformidades}
              volverA={`/local/tickets/${ticket.id}`}
              nombreInicial={sesion.nombre}
              enDispositivoTecnico={false}
              firmada={!!q.conformidad}
            />
          ) : null}

          {ticket.estado === 'resuelto' ? (
            <section aria-labelledby="cerrar-pedido" className="hoja flex flex-col gap-4 p-4">
              <h2 id="cerrar-pedido" className="text-xl font-semibold">{textos.titulos.quedoResuelto}</h2>
              <AccionesTicket
                ticket={{ id: ticket.id, version: ticket.version, estado: ticket.estado }}
                gestiona={false}
                puedeCrearOt={false}
                puedeCerrar
                otros={[]}
              />
            </section>
          ) : null}

          {orden ? <TrabajoOt orden={orden} /> : null}

          <SeccionArchivos entidad="ticket" entidadId={ticket.id} archivos={archivos} puedeSubir={!['rechazado', 'cerrado', 'unido'].includes(ticket.estado)} subido={!!q.subido} quitado={!!q.quitado} portal />

        </div>

        <section aria-labelledby="conversacion" className="hoja min-w-0 p-4">
          <h2 id="conversacion" className="mb-4 text-xl font-semibold">{textos.titulos.conversacion}</h2>
          {mensajes.length === 0 ? <p className="mb-4 text-texto-2">{textos.mensajes.sinMensajes}</p> : null}
          <ol className="mb-6 flex flex-col gap-3">
            {mensajes.map((m) => (
              <li
                key={m.id}
                className={cx(
                  'rounded-lg border border-borde px-4 py-3',
                  m.autorTipo === 'sistema' ? 'bg-superficie-2 text-texto-2' : m.autorNombre === sesion.nombre ? 'bg-marca-suave' : 'bg-fondo',
                )}
              >
                <p className="flex flex-wrap items-center gap-x-3 text-sm">
                  {m.autorTipo === 'sistema' ? <Info aria-hidden="true" className="size-4" /> : null}
                  {m.autorTipo === 'sistema' ? null : <span className="font-semibold">{m.autorNombre || '—'}</span>}
                  <span className="numeros text-texto-2">{fechaHora(m.creadoEn)}</span>
                </p>
                <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{m.texto}</p>
              </li>
            ))}
          </ol>
          {['cerrado', 'rechazado', 'unido'].includes(ticket.estado) ? null : <NuevoMensaje id={ticket.id} />}
        </section>
      </div>
    </>
  );
}
