import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ClipboardCheck, QrCode, Ticket as TicketIcono } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_EQUIPO, fechaCorta } from '@/componentes/estados';
import { FormularioEquipo } from '../FormularioEquipo';
import { Traslado } from '../Traslado';
import { EtiquetaEquipo } from '../EtiquetaEquipo';
import { HistorialEquipo } from '@/componentes/tickets/FichaReporte';
import { ZonaEliminar } from '@/componentes/eliminar/ZonaEliminar';

export const metadata: Metadata = { title: 'Equipo' };

export default async function PaginaEquipo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; etiqueta?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.ver')) notFound();
  const { id } = await params;
  const { creado, etiqueta } = await searchParams;
  const repo = await repositorio();
  const equipo = await repo.equipo(empresa.id, id);
  if (!equipo) notFound();
  const puedeTrasladar = puede(permisos, 'equipos.trasladar', 'empresa');
  const [areas, tipos, locales, traslados, ordenes, tickets] = await Promise.all([
    repo.areas(empresa.id),
    repo.tiposEquipo(empresa.id),
    puedeTrasladar ? repo.locales(empresa.id) : Promise.resolve([]),
    repo.traslados(empresa.id, id),
    // Lo que se le hizo y lo que se pidió: para decidir si se repara o se cambia (ADR 158).
    puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { equipoId: id }) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id) : Promise.resolve([]),
  ]);
  const estado = ESTADO_EQUIPO[equipo.estado];

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={`${equipo.codigo} · ${equipo.nombre}`}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            <span>{equipo.localNombre}</span>
          </span>
        }
        acciones={
          <>
            {puede(permisos, 'ordenes.crear', 'locales_asignados') ? (
              <BotonEnlace
                href={`/admin/ordenes/nueva?local=${equipo.localId}&equipo=${equipo.id}`}
                icono={<ClipboardCheck className="size-5" />}
              >
                {textos.botones.nuevaOrden}
              </BotonEnlace>
            ) : puede(permisos, 'tickets.crear', 'locales_asignados') ? (
              <BotonEnlace href={`/admin/tickets/nuevo?equipo=${equipo.id}`} icono={<TicketIcono className="size-5" />}>
                {textos.botones.nuevoTicket}
              </BotonEnlace>
            ) : null}
            <BotonEnlace href={`/admin/equipos/${id}/etiqueta`} variante="secundario" icono={<QrCode className="size-5" />}>
              {textos.botones.imprimirEtiqueta}
            </BotonEnlace>
          </>
        }
      />
      {creado ? <Alerta tono="exito">{textos.mensajes.equipoGuardado}</Alerta> : null}
      {etiqueta === 'asignada' ? <Alerta tono="exito">{textos.mensajes.etiquetaAsignada}</Alerta> : null}
      {etiqueta === 'generada' ? <Alerta tono="exito">{textos.mensajes.etiquetaGenerada}</Alerta> : null}
      {etiqueta === 'error' ? <Alerta tono="alerta">{textos.mensajes.etiquetaNoAsignada}</Alerta> : null}
      {puede(permisos, 'ordenes.ver') || puede(permisos, 'tickets.ver') ? (
        <HistorialEquipo pedidos={tickets.filter((t) => t.equipoId === id)} ordenes={ordenes} limite={null} />
      ) : null}
      <FormularioEquipo
        equipo={equipo}
        locales={[]}
        areas={areas}
        tipos={tipos}
        editable={puede(permisos, 'equipos.editar')}
      />
      {puedeTrasladar ? (
        <Traslado
          equipo={{ id: equipo.id, version: equipo.version, localId: equipo.localId }}
          locales={locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }))}
        />
      ) : null}
      {puede(permisos, 'equipos.editar') ? (
        <section aria-labelledby="etiqueta" className="flex flex-col gap-4 hoja p-5">
          <h2 id="etiqueta" className="text-xl font-semibold">{textos.titulos.etiquetaQr}</h2>
          <EtiquetaEquipo key={equipo.codigoQr} equipo={{ id: equipo.id, version: equipo.version, codigoQr: equipo.codigoQr }} />
        </section>
      ) : null}
      <section aria-labelledby="historial" className="hoja p-5">
        <h2 id="historial" className="text-xl font-semibold">{textos.titulos.historialTraslados}</h2>
        {traslados.length === 0 ? (
          <p className="mt-3 text-texto-2">{textos.mensajes.sinTraslados}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {traslados.map((t) => (
              <li key={t.id} className="flex flex-col gap-1 border-l-4 border-marca pl-3">
                <span className="font-semibold [overflow-wrap:anywhere]">
                  {fechaCorta(t.fecha)}: {t.origen} → {t.destino}
                </span>
                {t.motivo ? <span className="text-texto-2 [overflow-wrap:anywhere]">{t.motivo}</span> : null}
                {t.por ? <span className="text-sm text-texto-2">{t.por}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      {puede(permisos, 'equipos.editar') ? <ZonaEliminar tipo="equipo" id={equipo.id} /> : null}
    </div>
  );
}
