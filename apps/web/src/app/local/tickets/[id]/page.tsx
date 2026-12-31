import type { Metadata } from 'next';
import { Miga } from '@/componentes/Miga';
import { notFound } from 'next/navigation';
import { ChevronDown, Home, PenLine, Ticket } from 'lucide-react';
import { puede, type ReporteLocal } from '@gior/shared';
import { Alerta, Insignia, cx, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { PRIORIDAD_ORDEN, codigoTicket } from '@/componentes/estados';
import { EtiquetaTipo } from '@/componentes/tickets/TipoTicket';
import { fechaHora } from '@/lib/fechas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ESTADO_PORTAL, estadoDelPedido, textoEventoPortal } from '@/lib/portal-pedido';
import { FichaConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { FirmarConformidadPortal } from '@/componentes/conformidad/FirmarConformidadPortal';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { AccionesTicket } from '@/app/admin/tickets/AccionesTicket';
import { FichaReporte } from '@/componentes/tickets/FichaReporte';
import { BotonWhatsapp } from '../../BotonWhatsapp';
import { CirculoEstado, EtiquetaEstado } from '../../EstadoPedido';
import { MensajePortal } from '../../MensajePortal';

export const metadata: Metadata = { title: 'Pedido' };

const P = textos.portal;
const CERRADOS = ['cerrado', 'rechazado', 'unido'];

/** ¿El reporte tiene algo más que el contacto? (si no, no se muestra: era una tarjeta con un solo dato). */
const reporteConDatos = (r: ReporteLocal) =>
  r.sintomas.length > 0 || r.peligros.length > 0 || !!r.funciona || !!r.afectaVenta || !!r.desde || !!r.horario;

/**
 * Un pedido visto por el encargado (ADR 068 y 181). Arriba, grande, "Qué está pasando": quién va, qué día y el estado
 * en palabras simples, con WhatsApp. Si el técnico terminó, la firma va en una tarjeta destacada justo debajo.
 * Después, lo que contó, las fotos, qué pasó con el pedido y los mensajes. En computadora, en dos columnas.
 */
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
  // ADR 202: lo que reportó un técnico el encargado solo lo mira; lo sigue y lo cierra el coordinador.
  const tecnico = ticket.tipo === 'tecnico';
  const puedeCerrar = !tecnico && (puede(permisos, 'tickets.crear', 'locales_asignados') || ticket.creadoPor === sesion.usuarioId);
  const cerrado = CERRADOS.includes(ticket.estado);
  const [mensajes, otConformidad, conformidades, archivos, visita, contactos] = await Promise.all([
    repo.mensajesTicket(empresa.id, id),
    ticket.otId ? repo.otParaConformidad(empresa.id, ticket.otId) : Promise.resolve(null),
    ticket.otId ? repo.conformidades(empresa.id, ticket.otId) : Promise.resolve([]),
    repo.archivos(empresa.id, 'ticket', id),
    ticket.otId ? repo.visitaDelPedido(empresa.id, id) : Promise.resolve(null),
    cerrado ? Promise.resolve([]) : repo.contactosDelPedido(empresa.id, id),
  ]);
  const puedeFirmar = !tecnico && !!otConformidad?.puedeFirmar;
  const [ultima, ...anteriores] = conformidades;
  const estado = estadoDelPedido({
    estado: ticket.estado,
    tipo: ticket.tipo,
    motivo: ticket.motivo,
    visita,
    puedeFirmar,
    firma: ultima ? { conforme: ultima.conforme } : null,
  });
  const paraFirmar = estado.estado === 'firmar' && !!ticket.otId;
  const eventos = mensajes.filter((m) => m.autorTipo === 'sistema');
  const charla = mensajes.filter((m) => m.autorTipo !== 'sistema');
  const volverA = `/local/tickets/${ticket.id}`;
  const botonesSeguir = (
    <span className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <BotonEnlace href="/local/pedidos" variante="secundario" icono={<Ticket className="size-5" />}>
        {P.verMisPedidos}
      </BotonEnlace>
      <BotonEnlace href="/local" variante="secundario" icono={<Home className="size-5" />}>
        {P.volverInicio}
      </BotonEnlace>
    </span>
  );

  return (
    <div data-ancho="amplio" className="flex flex-col gap-6">
      <Miga href="/local">
        {textos.titulos.miLocal}
      </Miga>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{ticket.titulo}</h1>
        <p className="flex flex-wrap gap-x-3 text-sm text-texto-2">
          {ticket.equipoNombre ? <span className="[overflow-wrap:anywhere]">{ticket.equipoNombre}</span> : null}
          <span className="numeros">{fechaHora(ticket.creadoEn)}</span>
          <span className="numeros">{codigoTicket(ticket.numero)}</span>
        </p>
      </div>

      {/* Confirmaciones arriba, donde se ven al volver de enviar o firmar (ADR 181). */}
      {q.creado ? (
        <Alerta tono="exito" titulo={P.pedidoRecibido}>
          {P.pedidoRecibidoSigue}
          {botonesSeguir}
        </Alerta>
      ) : null}
      {q.conformidad && ultima ? (
        <Alerta tono="exito" titulo={ultima.conforme ? P.firmasteBien : P.firmasteMal}>
          {botonesSeguir}
        </Alerta>
      ) : null}
      {q.fotos === '0' ? <Alerta tono="alerta">{textos.mensajes.fotosNoSubidas}</Alerta> : null}
      {q.videos === '0' ? <Alerta tono="alerta">{textos.mensajes.videosNoSubieron}</Alerta> : null}
      {q.estado ? (
        <Alerta tono="exito">{q.estado === 'cerrado' ? P.cerrastePedido : P.tuPedidoQuedo.replace('{estado}', ESTADO_PORTAL[estado.estado].texto)}</Alerta>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="que-pasa" className="hoja flex flex-col gap-4 p-4" data-prueba="que-pasa">
            <h2 id="que-pasa" className="text-base font-semibold text-texto-2">{P.queEstaPasando}</h2>
            <div className="flex items-center gap-3">
              <CirculoEstado estado={estado.estado} grande />
              <p className="text-xl font-bold leading-snug [overflow-wrap:anywhere] sm:text-2xl">{estado.proximo}</p>
            </div>
            <p className="flex flex-wrap items-center gap-2">
              <EtiquetaEstado estado={estado.estado} />
              <Insignia tono={PRIORIDAD_ORDEN[ticket.urgencia].tono}>{PRIORIDAD_ORDEN[ticket.urgencia].texto}</Insignia>
              {tecnico ? <EtiquetaTipo tipo="tecnico" texto={textos.problemas.portalEtiqueta} /> : null}
            </p>
            {visita && (visita.tecnicos.length > 0 || visita.iniciadaEn || visita.finalizadaEn) ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                {visita.tecnicos.length > 0 ? (
                  <>
                    <dt className="text-texto-2">{textos.etiquetas.quienVa}</dt>
                    <dd className="font-semibold [overflow-wrap:anywhere]">{visita.tecnicos.join(', ')}</dd>
                  </>
                ) : null}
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
            ) : null}
            {contactos.length > 0 ? (
              <ul aria-label={P.escribirWhatsapp} className="flex flex-col divide-y divide-borde border-t border-borde">
                {contactos.map((c) => (
                  <li key={c.id} className="flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between [&:not(:first-child)]:mt-3">
                    <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
                      <span className="font-semibold">{c.nombre}</span>
                      <span className="text-sm text-texto-2">{c.referente ? P.supervisorSiempre : P.tecnicoEnTurno}</span>
                    </span>
                    <span className="[&>a]:w-full sm:[&>a]:w-auto">
                      <BotonWhatsapp
                        nombre={c.nombre}
                        telefono={c.telefono}
                        mensaje={P.whatsappPedido.replace('{local}', ticket.localNombre).replace('{pedido}', codigoTicket(ticket.numero)).replace('{titulo}', ticket.titulo)}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {paraFirmar ? (
            // Lo que tiene que hacer: la firma, destacada y justo debajo de lo que pasa (ADR 181).
            <section id="conformidad" aria-labelledby="firmar-titulo" className="hoja flex scroll-mt-24 flex-col gap-4 border-2 border-alerta p-4">
              <div className="-m-4 mb-0 flex items-start gap-3 rounded-t bg-alerta-suave p-4">
                <PenLine aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-alerta" />
                <div>
                  <h2 id="firmar-titulo" className="text-xl font-semibold">{P.firmarTitulo}</h2>
                  <p>{P.firmarBajada}</p>
                </div>
              </div>
              <FirmarConformidadPortal ordenId={ticket.otId!} volverA={volverA} nombreInicial={sesion.nombre} />
            </section>
          ) : null}

          {ticket.estado === 'resuelto' && puedeCerrar && !paraFirmar ? (
            // El encargado cierra o reabre el pedido resuelto desde su portal (antes lo hacía en el panel; ADR 134).
            <section aria-labelledby="cerrar-pedido" className="hoja flex flex-col gap-3 p-4">
              <h2 id="cerrar-pedido" className="text-xl font-semibold">{textos.titulos.quedoBien}</h2>
              <AccionesTicket ticket={{ id: ticket.id, version: ticket.version, estado: ticket.estado }} gestiona={false} puedeCrearOt={false} puedeCerrar otros={[]} portal />
            </section>
          ) : null}

          {!paraFirmar && ticket.otId && otConformidad && (ultima || puedeFirmar) ? (
            <section id="conformidad" aria-labelledby="conformidad-titulo" className="hoja flex scroll-mt-24 flex-col gap-4 p-4">
              <h2 id="conformidad-titulo" className="text-xl font-semibold">{textos.titulos.conformidad}</h2>
              {ultima ? <FichaConformidad c={ultima} portal /> : null}
              {anteriores.length > 0 ? (
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-marca">
                    {`${P.firmasAnteriores} (${anteriores.length})`}
                  </summary>
                  <div className="mt-3 flex flex-col gap-4">
                    {anteriores.map((c) => (
                      <FichaConformidad key={c.id} c={c} portal />
                    ))}
                  </div>
                </details>
              ) : null}
              {puedeFirmar ? (
                <details className="border-t border-borde pt-3">
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-marca">
                    {ultima ? textos.etiquetas.firmarDeNuevo : P.firmarTitulo}
                  </summary>
                  <div className="mt-4">
                    <FirmarConformidadPortal ordenId={ticket.otId} volverA={volverA} nombreInicial={sesion.nombre} />
                  </div>
                </details>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <details className="hoja group" open={!!q.creado || tecnico}>
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 p-4">
              <h2 id="lo-que-contaste" className="text-xl font-semibold">{tecnico ? textos.problemas.portalDetalle : P.loQueContaste}</h2>
              <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
            </summary>
            <section aria-labelledby="lo-que-contaste" className="flex flex-col gap-3 px-4 pb-4">
              {ticket.descripcion ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{ticket.descripcion}</p> : null}
              {ticket.motivo && !cerrado ? <p className="text-texto-2 [overflow-wrap:anywhere]">{ticket.motivo}</p> : null}
              {ticket.reporte && reporteConDatos(ticket.reporte) ? <FichaReporte reporte={ticket.reporte} incrustada /> : null}
              {/* Si se ve la ficha, el contacto ya está ahí: no se repite (ADR 199). */}
              {(ticket.reporte?.contactoNombre || ticket.reporte?.contactoTelefono) && !reporteConDatos(ticket.reporte) ? (
                <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">
                  {textos.reporte.contactoEtiqueta}: {[ticket.reporte.contactoNombre, ticket.reporte.contactoTelefono].filter(Boolean).join(' · ')}
                </p>
              ) : null}
            </section>
          </details>

          <SeccionArchivos entidad="ticket" entidadId={ticket.id} archivos={archivos} puedeSubir={!cerrado && !tecnico} subido={!!q.subido} quitado={!!q.quitado} portal />

          {eventos.length > 0 ? (
            <section aria-labelledby="historial-pedido" className="hoja flex flex-col gap-3 p-4">
              <h2 id="historial-pedido" className="text-xl font-semibold">{P.historialPedido}</h2>
              <ol className="flex flex-col gap-2 border-l-2 border-borde pl-4">
                {eventos.map((m) => (
                  <li key={m.id} className="relative flex flex-wrap items-baseline justify-between gap-x-3">
                    <span aria-hidden="true" className="absolute -left-[1.4rem] top-2 size-2.5 rounded-full bg-borde-campo" />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{textoEventoPortal(m.texto)}</span>
                    <span className="numeros text-xs text-texto-2">{fechaHora(m.creadoEn)}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {/* La conversación de un ticket técnico es de la oficina con el técnico. */}
          {tecnico ? null : <section aria-labelledby="conversacion" className="hoja flex flex-col gap-4 p-4">
            <h2 id="conversacion" className="text-xl font-semibold">{P.mensajes}</h2>
            {charla.length === 0 ? <p className="text-texto-2">{P.sinMensajes}</p> : null}
            {charla.length > 0 ? (
              <ol className="flex flex-col gap-3">
                {charla.map((m) => {
                  const mio = m.autorNombre === sesion.nombre;
                  return (
                    <li key={m.id} className={cx('flex', mio ? 'justify-end' : 'justify-start')}>
                      <div className={cx('max-w-[85%] rounded-2xl px-4 py-2', mio ? 'rounded-br-sm bg-marca-suave' : 'rounded-bl-sm bg-superficie-2')}>
                        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                          <span className="font-semibold">{mio ? P.yo : m.autorNombre || P.elTecnico}</span>
                          <span className="numeros text-xs text-texto-2">{fechaHora(m.creadoEn)}</span>
                        </p>
                        <p className="whitespace-pre-line [overflow-wrap:anywhere]">{m.texto}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : null}
            {cerrado ? null : <MensajePortal id={ticket.id} />}
          </section>}
        </div>
      </div>
    </div>
  );
}
