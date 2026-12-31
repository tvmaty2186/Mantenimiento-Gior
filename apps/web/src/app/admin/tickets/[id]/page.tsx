import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { Miga } from '@/componentes/Miga';
import { notFound } from 'next/navigation';
import { Bot, FileText, Info } from 'lucide-react';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { puede } from '@gior/shared';
import { Alerta, BarraEstados, Insignia, cx, textos } from '@gior/ui';
import { repositorio, type EstadoTicket } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { avisoCercanos, tecnicosCercanos } from '@/lib/cercanos';
import { TecnicosCerca } from '@/componentes/TecnicosCerca';
import { Encabezado } from '@/componentes/Encabezado';
import { ATENCION, ESTADO_TICKET, HACE_FALTA_TEXTO, PRIORIDAD_ORDEN, codigoOrden, codigoTicket } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { AccionesTicket } from '../AccionesTicket';
import { NuevoMensaje } from '../Conversacion';
import { SeccionConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { FormularioTicket } from '../FormularioTicket';
import { SeccionArchivos } from '@/componentes/archivos/SeccionArchivos';
import { iaDisponible } from '@/lib/ia/agente';
import { SugerenciaIa } from '../PropuestaIa';
import { separarSugeridos } from '@/lib/sugerencias-formularios';
import { sugerirTecnicos } from '../../ordenes/sugerencias';
import { FichaReporte, HistorialEquipo } from '@/componentes/tickets/FichaReporte';
import { EtiquetaTipo } from '@/componentes/tickets/TipoTicket';
import { OT_ABIERTAS, TICKETS_VIVOS } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Ticket' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-semibold text-texto-2">{etiqueta}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Pasos del flujo normal del ticket (rechazado y unido se ven con su insignia). */
const FLUJO_TICKET: EstadoTicket[] = ['abierto', 'en_revision', 'convertido_en_ot', 'resuelto', 'cerrado'];

export default async function PaginaTicket({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; estado?: string; clasificado?: string; conformidad?: string; subido?: string; quitado?: string; ia?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'tickets.ver')) notFound();
  const repo = await repositorio();
  const ticket = await repo.ticket(empresa.id, id);
  if (!ticket) notFound();
  const gestiona = puede(permisos, 'tickets.gestionar', 'locales_asignados');
  const [mensajes, areas, vivos, otConformidad, conformidades, archivos] = await Promise.all([
    repo.mensajesTicket(empresa.id, id),
    gestiona ? repo.areas(empresa.id) : Promise.resolve([]),
    gestiona ? repo.tickets(empresa.id, { estados: TICKETS_VIVOS }) : Promise.resolve([]),
    ticket.otId ? repo.otParaConformidad(empresa.id, ticket.otId) : Promise.resolve(null),
    ticket.otId ? repo.conformidades(empresa.id, ticket.otId) : Promise.resolve([]),
    repo.archivos(empresa.id, 'ticket', id),
  ]);
  const abierto = ticket.estado === 'abierto' || ticket.estado === 'en_revision';
  // ADR 131: lo que le pasó antes al equipo (otros pedidos y OT), para ver si el problema se repite.
  const [pedidosEquipo, ordenesEquipo] = ticket.equipoId
    ? await Promise.all([
        repo.tickets(empresa.id, { equipoId: ticket.equipoId }),
        puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { equipoId: ticket.equipoId }) : Promise.resolve([]),
      ]).then(([ts, os]) => [ts.filter((t) => t.id !== ticket.id), os] as const)
    : [[], []];
  const [cercanos, propuestas] = gestiona && abierto
    ? await Promise.all([tecnicosCercanos(repo, empresa.id, permisos, ticket), repo.propuestasIa(empresa.id, id)])
    : [null, []];
  const propuestaPendiente = propuestas.find((p) => p.estado === 'pendiente') ?? null;
  // Técnicos para el formulario corto de "Crear OT" (mismos sugeridos que en la OT, ADR 058).
  const puedeCrearOt = puede(permisos, 'ordenes.crear', 'locales_asignados');
  const asigna = gestiona && abierto && puedeCrearOt && puede(permisos, 'ordenes.asignar', 'locales_asignados');
  const ahora = Date.now();
  const [tecnicosEmpresa, turnos, ordenes] = asigna
    ? await Promise.all([
        repo.tecnicosDetalle(empresa.id),
        puede(permisos, 'turnos.ver', 'empresa')
          ? repo.turnos(empresa.id, new Date(ahora - 86_400_000).toISOString(), new Date(ahora + 31 * 86_400_000).toISOString())
          : Promise.resolve(null),
        repo.ordenes(empresa.id, { estados: OT_ABIERTAS }),
      ])
    : [[], null, []];
  const opcionesTecnicos = asigna
    ? sugerirTecnicos(tecnicosEmpresa, {
        orden: { localId: ticket.localId, areaId: ticket.areaId },
        areas: areas.map((a) => ({ id: a.id, nombre: a.nombre })),
        turnos,
        ordenes,
      }).map((t) => ({ id: t.id, nombre: t.nombre, sugerida: t.sugerida, motivos: t.motivos }))
    : undefined;
  // ADR 118: tickets abiertos del mismo local y OTs del local que no empezaron, para juntar en una OT.
  const juntar = gestiona && abierto && puedeCrearOt;
  const delLocal = juntar
    ? vivos
        .filter((t) => t.id !== ticket.id && t.localId === ticket.localId && (t.estado === 'abierto' || t.estado === 'en_revision'))
        .map((t) => ({ id: t.id, nombre: `${codigoTicket(t.numero)} · ${t.titulo}` }))
    : [];
  const otsDelLocal = juntar
    ? (ordenes.length ? ordenes : await repo.ordenes(empresa.id, { localId: ticket.localId, estados: ['nueva', 'asignada'] }))
        .filter((o) => o.localId === ticket.localId && (o.estado === 'nueva' || o.estado === 'asignada'))
        .map((o) => ({ id: o.id, nombre: `${codigoOrden(o.numero)} · ${o.titulo}` }))
    : [];
  // Formularios para la OT nueva, con los que sirven para este equipo (o para el local) primero (ADR 051 y 158).
  const [publicados, equipoTicket] = juntar
    ? await Promise.all([
        puede(permisos, 'formularios.ver') ? repo.formularios(empresa.id).then((l) => l.filter((f) => f.estado === 'publicado')) : Promise.resolve([]),
        ticket.equipoId ? repo.equipo(empresa.id, ticket.equipoId) : Promise.resolve(null),
      ])
    : [[], null];
  const separados = separarSugeridos(publicados, ticket.equipoId ? [equipoTicket?.tipo ?? ''] : []);
  const formularios = separados.sugeridos.length
    ? [...separados.sugeridos.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: true })), ...separados.otros.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: false }))]
    : publicados.map((f) => ({ id: f.id, nombre: f.nombre }));
  const otros = vivos
    .filter((t) => t.id !== ticket.id)
    .map((t) => ({ id: t.id, texto: `${codigoTicket(t.numero)} · ${t.titulo}` }));
  // ADR 202: el ticket técnico lo cierra quien gestiona; ahí escriben y suben fotos quien gestiona y quien lo reportó.
  const tecnico = ticket.tipo === 'tecnico';
  const puedeCerrar = gestiona || (!tecnico && (puede(permisos, 'tickets.crear', 'locales_asignados') || ticket.creadoPor === sesion.usuarioId));
  const puedeAportar = !['rechazado', 'cerrado', 'unido'].includes(ticket.estado) && (!tecnico || gestiona || ticket.creadoPor === sesion.usuarioId);

  const editable = gestiona && abierto;
  const acciones = (
    <AccionesTicket
      ticket={{ id: ticket.id, version: ticket.version, estado: ticket.estado }}
      gestiona={gestiona}
      puedeCrearOt={puedeCrearOt}
      puedeCerrar={puedeCerrar}
      otros={otros}
      tecnicos={opcionesTecnicos}
      formularios={formularios}
      preelegir={!!ticket.equipoId}
      delLocal={delLocal}
      otsDelLocal={otsDelLocal}
    />
  );
  const hayAcciones = (gestiona && abierto) || (ticket.estado === 'resuelto' && puedeCerrar);

  // ADR 183: la acción principal arriba, y en dos columnas a pantalla ancha: a la izquierda lo que contó el local,
  // las fotos y la conversación; a la derecha los datos (editables si se gestiona: una sola vez, no repetidos).
  return (
    <div className="flex w-full flex-col gap-6">
      <Miga href="/admin/tickets">{textos.titulos.tickets}</Miga>
      <Encabezado
        titulo={`${codigoTicket(ticket.numero)} · ${ticket.titulo}`}
        acciones={
          <BotonEnlace href={`/admin/tickets/${ticket.id}/pdf`} variante="secundario" icono={<FileText className="size-5" />}>
            {textos.botones.ticketPdf}
          </BotonEnlace>
        }
      />
      {FLUJO_TICKET.includes(ticket.estado) ? (
        <BarraEstados
          etiqueta={textos.etiquetas.estadoTicket}
          actual={ticket.estado}
          pasos={FLUJO_TICKET.map((e) => ({ id: e, texto: ESTADO_TICKET[e].texto }))}
        />
      ) : null}
      {q.creado ? <Alerta tono="exito">{textos.mensajes.ticketCreado}</Alerta> : null}
      {q.clasificado ? <Alerta tono="exito">{textos.mensajes.ticketActualizado}</Alerta> : null}
      {q.estado ? (
        <Alerta tono="exito">
          {q.estado in ESTADO_TICKET
            ? `${textos.mensajes.ticketQuedo} ${ESTADO_TICKET[q.estado as keyof typeof ESTADO_TICKET].texto}.`
            : textos.mensajes.estadoTicketCambiado}
        </Alerta>
      ) : null}

      {hayAcciones ? (
        <section aria-label={textos.titulos.gestionTicket} className="hoja p-4">
          {ticket.estado === 'cerrado' ? <p className="mb-4 text-texto-2">{textos.mensajes.ticketCerradoAviso}</p> : null}
          {acciones}
        </section>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,30rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          {ticket.descripcion ? (
            <section aria-labelledby="detalle-ticket" className="hoja p-5">
              <h2 id="detalle-ticket" className="mb-2 text-xl font-semibold">{textos.etiquetas.descripcion}</h2>
              <p className="whitespace-pre-line [overflow-wrap:anywhere]">{ticket.descripcion}</p>
            </section>
          ) : null}
          {ticket.reporte ? <FichaReporte reporte={ticket.reporte} /> : null}

          {ticket.otId && otConformidad ? (
            <SeccionConformidad
              ordenId={ticket.otId}
              ot={otConformidad}
              conformidades={conformidades}
              volverA={`/admin/tickets/${ticket.id}`}
              nombreInicial={sesion.nombre}
              enDispositivoTecnico={false}
              firmada={!!q.conformidad}
            />
          ) : null}

          <SeccionArchivos entidad="ticket" entidadId={ticket.id} archivos={archivos} puedeSubir={puedeAportar} subido={!!q.subido} quitado={!!q.quitado} />

          <section aria-labelledby="conversacion" className="hoja p-5">
            <h2 id="conversacion" className="mb-4 text-xl font-semibold">{textos.titulos.conversacion}</h2>
            {mensajes.length === 0 ? <p className="mb-4 text-texto-2">{textos.mensajes.sinMensajes}</p> : null}
            <ol className="mb-6 flex flex-col gap-3">
              {mensajes.map((m) => {
                const propio = m.autorTipo === 'usuario' && m.autorNombre === sesion.nombre;
                return (
                  <li
                    key={m.id}
                    className={cx(
                      'rounded-lg border border-borde px-4 py-3',
                      m.autorTipo === 'sistema' ? 'bg-superficie-2 text-texto-2' : propio ? 'bg-marca-suave' : 'bg-fondo',
                    )}
                  >
                    <p className="flex flex-wrap items-center gap-x-3 text-sm">
                      {m.autorTipo === 'sistema' ? <Info aria-hidden="true" className="size-4" /> : null}
                      {m.autorTipo === 'agente_ia' ? <Bot aria-hidden="true" className="size-4" /> : null}
                      <span className="font-semibold">{m.autorNombre || '—'}</span>
                      <span className="numeros text-texto-2">{fechaHora(m.creadoEn)}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{m.texto}</p>
                  </li>
                );
              })}
            </ol>
            {puedeAportar ? <NuevoMensaje id={ticket.id} /> : null}
          </section>

          {ticket.equipoId ? <HistorialEquipo pedidos={pedidosEquipo} ordenes={ordenesEquipo} /> : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="datos-ticket" className="hoja p-5">
            <h2 id="datos-ticket" className="mb-4 text-xl font-semibold">{textos.titulos.datosTicket}</h2>
            <dl className={cx('grid gap-4', editable ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2')}>
              <Dato etiqueta={textos.etiquetas.estado}>
                <Insignia tono={ESTADO_TICKET[ticket.estado].tono}>{ESTADO_TICKET[ticket.estado].texto}</Insignia>
              </Dato>
              <Dato etiqueta={textos.problemas.tipo}>
                <EtiquetaTipo tipo={ticket.tipo} />
              </Dato>
              {ticket.haceFalta ? <Dato etiqueta={textos.problemas.haceFalta}><strong>{HACE_FALTA_TEXTO[ticket.haceFalta]}</strong></Dato> : null}
              {editable ? null : (
                <>
                  <Dato etiqueta={textos.etiquetas.urgencia}>
                    <Insignia tono={PRIORIDAD_ORDEN[ticket.urgencia].tono}>{PRIORIDAD_ORDEN[ticket.urgencia].texto}</Insignia>
                  </Dato>
                  <Dato etiqueta={textos.etiquetas.atencion}>
                    <Insignia tono={ATENCION[ticket.atencion ?? 'programada'].tono}>{ATENCION[ticket.atencion ?? 'programada'].texto}</Insignia>
                  </Dato>
                  <Dato etiqueta={textos.etiquetas.especialidad}>{ticket.areaNombre ?? '—'}</Dato>
                </>
              )}
              <Dato etiqueta={textos.etiquetas.local}>{ticket.localNombre}</Dato>
              <Dato etiqueta={textos.etiquetas.equipo}>{ticket.equipoNombre ?? '—'}</Dato>
              <Dato etiqueta={tecnico ? textos.problemas.loEncontro : textos.etiquetas.creadoPor}>
                {ticket.creadoPorNombre} · <span className="numeros">{fechaHora(ticket.creadoEn)}</span>
              </Dato>
              {ticket.reportadoEnOtId && ticket.reportadoEnOtNumero !== null ? (
                <Dato etiqueta={textos.problemas.enLaOt}>
                  <Link href={`/admin/ordenes/${ticket.reportadoEnOtId}`} className="font-semibold text-marca underline underline-offset-4">
                    {codigoOrden(ticket.reportadoEnOtNumero)}
                  </Link>
                </Dato>
              ) : null}
              {ticket.otId && ticket.otNumero !== null ? (
                <Dato etiqueta={textos.etiquetas.ordenTrabajo}>
                  <Link href={`/admin/ordenes/${ticket.otId}`} className="font-semibold text-marca underline underline-offset-4">
                    {codigoOrden(ticket.otNumero)}
                  </Link>
                </Dato>
              ) : null}
              {ticket.unidoAId && ticket.unidoANumero !== null ? (
                <Dato etiqueta={textos.etiquetas.ticketDestino}>
                  <Link href={`/admin/tickets/${ticket.unidoAId}`} className="font-semibold text-marca underline underline-offset-4">
                    {codigoTicket(ticket.unidoANumero)}
                  </Link>
                </Dato>
              ) : null}
              {ticket.motivo ? <Dato etiqueta={textos.etiquetas.motivoCambio}>{ticket.motivo}</Dato> : null}
            </dl>
            {editable ? (
              <div className="mt-5 border-t border-borde pt-5">
                <FormularioTicket
                  key={ticket.version}
                  ticket={ticket}
                  areas={areas.filter((a) => a.activo || a.id === ticket.areaId).map((a) => ({ id: a.id, nombre: a.nombre }))}
                />
              </div>
            ) : null}
          </section>

          {cercanos ? (
            <div className="hoja p-5">
              <TecnicosCerca lista={cercanos.lista} aviso={avisoCercanos(cercanos)} />
            </div>
          ) : null}

          {editable ? (
            <section id="sugerencia-ia" aria-labelledby="titulo-sugerencia-ia" className="hoja p-5">
              <h2 id="titulo-sugerencia-ia" className="mb-4 flex items-center gap-2 text-xl font-semibold">
                <Bot aria-hidden="true" className="size-5" />
                {textos.titulos.sugerenciaIa}
              </h2>
              <SugerenciaIa
                ticket={{ id: ticket.id, version: ticket.version }}
                disponible={iaDisponible()}
                propuesta={propuestaPendiente}
                recienPedida={!!q.ia}
              />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
