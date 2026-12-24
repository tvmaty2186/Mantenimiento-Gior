import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Info } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, BarraEstados, Insignia, cx, textos } from '@gior/ui';
import { repositorio, type EstadoTicket } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { ESTADO_TICKET, PRIORIDAD_ORDEN, codigoTicket } from '@/componentes/estados';
import { fechaHora, fechaProgramada } from '@/lib/fechas';
import { SeccionConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { NuevoMensaje } from '@/app/admin/tickets/Conversacion';
import { AccionesTicket } from '@/app/admin/tickets/AccionesTicket';
import { FichaReporte } from '@/componentes/tickets/FichaReporte';
import { BotonWhatsapp } from '../../BotonWhatsapp';

export const metadata: Metadata = { title: 'Pedido' };

const FLUJO: EstadoTicket[] = ['abierto', 'en_revision', 'convertido_en_ot', 'resuelto', 'cerrado'];

/** Un pedido visto por el encargado (ADR 068): estado, firma del trabajo, fotos y mensajes. */
export default async function PaginaPedido({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; fotos?: string; videos?: string; estado?: string; conformidad?: string; subido?: string; quitado?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const ticket = await repo.ticket(empresa.id, id);
  if (!ticket) notFound();
  const puedeCerrar = puede(permisos, 'tickets.crear', 'locales_asignados') || ticket.creadoPor === sesion.usuarioId;
  const [mensajes, otConformidad, conformidades, archivos, visita, contactos] = await Promise.all([
    repo.mensajesTicket(empresa.id, id),
    ticket.otId ? repo.otParaConformidad(empresa.id, ticket.otId) : Promise.resolve(null),
    ticket.otId ? repo.conformidades(empresa.id, ticket.otId) : Promise.resolve([]),
    repo.archivos(empresa.id, 'ticket', id),
    ticket.otId ? repo.visitaDelPedido(empresa.id, id) : Promise.resolve(null),
    ['cerrado', 'rechazado', 'unido'].includes(ticket.estado) ? Promise.resolve([]) : repo.contactosDelPedido(empresa.id, id),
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
      {q.fotos === '0' ? <Alerta tono="alerta">{textos.mensajes.fotosNoSubidas}</Alerta> : null}
      {q.videos === '0' ? <Alerta tono="alerta">{textos.mensajes.videosNoSubieron}</Alerta> : null}
      {q.estado && q.estado in ESTADO_TICKET ? (
        <Alerta tono="exito">{`${textos.mensajes.ticketQuedo} ${ESTADO_TICKET[q.estado as keyof typeof ESTADO_TICKET].texto}.`}</Alerta>
      ) : null}
      {FLUJO.includes(ticket.estado) ? (
        <BarraEstados
          etiqueta={textos.etiquetas.estadoTicket}
          actual={ticket.estado}
          pasos={FLUJO.map((e) => ({ id: e, texto: ESTADO_TICKET[e].texto }))}
        />
      ) : null}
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

      {contactos.length > 0 ? (
        <section aria-labelledby="escribir" className="hoja flex flex-col gap-3 p-4">
          <h2 id="escribir" className="text-xl font-semibold">{textos.portal.escribirWhatsapp}</h2>
          <ul className="flex flex-col divide-y divide-borde">
            {contactos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
                  <span className="font-semibold">{c.nombre}</span>
                  <span className="text-sm text-texto-2">{c.referente ? textos.portal.supervisorSiempre : textos.portal.tecnicoEnTurno}</span>
                </span>
                <BotonWhatsapp
                  nombre={c.nombre}
                  telefono={c.telefono}
                  mensaje={textos.portal.whatsappPedido.replace('{local}', ticket.localNombre).replace('{pedido}', codigoTicket(ticket.numero)).replace('{titulo}', ticket.titulo)}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {ticket.reporte ? <FichaReporte reporte={ticket.reporte} /> : null}

      {visita ? (
        <section aria-labelledby="visita" className="hoja flex flex-col gap-3 p-4">
          <h2 id="visita" className="text-xl font-semibold">{textos.titulos.visitaPedido}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-texto-2">{textos.etiquetas.quienVa}</dt>
            <dd className="[overflow-wrap:anywhere]">{visita.tecnicos.length > 0 ? visita.tecnicos.join(', ') : textos.mensajes.sinTecnicoTodavia}</dd>
            <dt className="text-texto-2">{textos.etiquetas.cuando}</dt>
            <dd className="numeros">{visita.programadaPara ? fechaProgramada(visita.programadaPara) : textos.mensajes.sinDiaTodavia}</dd>
            {visita.iniciadaEn ? (
              <>
                <dt className="text-texto-2">{textos.etiquetas.llego}</dt>
                <dd className="numeros">{fechaHora(visita.iniciadaEn)}</dd>
              </>
            ) : null}
            {visita.finalizadaEn ? (
              <>
                <dt className="text-texto-2">{textos.etiquetas.termino}</dt>
                <dd className="numeros">{fechaHora(visita.finalizadaEn)}</dd>
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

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

      {ticket.estado === 'resuelto' && puedeCerrar ? (
        // El encargado cierra o reabre el pedido resuelto desde su portal (antes lo hacía en el panel; ADR 134).
        <section aria-labelledby="cerrar-pedido" className="hoja flex flex-col gap-3 p-4">
          <h2 id="cerrar-pedido" className="text-xl font-semibold">{textos.titulos.quedoBien}</h2>
          <AccionesTicket ticket={{ id: ticket.id, version: ticket.version, estado: ticket.estado }} gestiona={false} puedeCrearOt={false} puedeCerrar otros={[]} portal />
        </section>
      ) : null}

      <SeccionArchivos entidad="ticket" entidadId={ticket.id} archivos={archivos} puedeSubir={!['rechazado', 'cerrado', 'unido'].includes(ticket.estado)} subido={!!q.subido} quitado={!!q.quitado} portal />

      <section aria-labelledby="conversacion" className="hoja p-4">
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
                <span className="font-semibold">{m.autorNombre || '—'}</span>
                <span className="numeros text-texto-2">{fechaHora(m.creadoEn)}</span>
              </p>
              <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{m.texto}</p>
            </li>
          ))}
        </ol>
        {['cerrado', 'rechazado', 'unido'].includes(ticket.estado) ? null : <NuevoMensaje id={ticket.id} />}
      </section>
    </>
  );
}
