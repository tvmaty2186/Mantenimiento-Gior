import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronDown, Megaphone } from 'lucide-react';
import { fechaLatina, puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { cuandoVa } from '@/lib/portal-pedido';
import { fechaCorta } from '@/componentes/estados';
import { TarjetaPedido } from '../../TarjetaPedido';
import { conEstado, datosPortal, TERMINADOS } from '../../portal';
import { EstadoEquipoPortal } from '../EstadoEquipoPortal';

export const metadata: Metadata = { title: 'Equipo' };

/**
 * Ficha del equipo en el portal (ADR 128 y 181): arriba el estado (con pedido abierto si lo tiene), el último arreglo
 * y la próxima visita; Reportar un problema con el equipo elegido; sus pedidos; los datos técnicos, plegados.
 */
export default async function PaginaEquipoPortal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos, repo, locales } = await datosPortal();
  if (!puede(permisos, 'equipos.ver')) notFound();
  const equipo = await repo.equipo(empresa.id, id);
  if (!equipo || !locales.some((l) => l.id === equipo.localId)) notFound();
  const tickets = (await repo.tickets(empresa.id)).filter((t) => t.equipoId === equipo.id).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const pedidos = await conEstado(repo, empresa.id, tickets);
  const abiertos = pedidos.filter((p) => !TERMINADOS.includes(p.ticket.estado));
  const ultimoArreglo = pedidos.find((p) => p.ticket.estado === 'cerrado' || p.estado.estado === 'terminado');
  const proxima = abiertos
    .map((p) => p.visita?.programadaPara)
    .filter((f): f is string => !!f && f >= new Date().toISOString().slice(0, 10))
    .sort()[0];
  const datos: Array<[string, string | null]> = [
    [textos.etiquetas.tipo, equipo.tipo],
    [textos.etiquetas.marca, equipo.marca],
    [textos.etiquetas.modelo, equipo.modelo],
    [textos.etiquetas.nroSerie, equipo.nroSerie],
    [textos.etiquetas.ubicacionInterna, equipo.ubicacionInterna],
    [textos.etiquetas.garantiaHasta, equipo.garantiaHasta ? fechaLatina(equipo.garantiaHasta) : null],
    [textos.etiquetas.codigo, equipo.codigo],
  ];
  const puedeReportar = puede(permisos, 'tickets.crear', 'locales_asignados');

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{equipo.nombre}</h1>
        <div className="flex flex-wrap items-center gap-2 text-texto-2">
          <EstadoEquipoPortal estado={equipo.estado} conPedido={abiertos.length > 0} />
          {equipo.ubicacionInterna ? <span className="[overflow-wrap:anywhere]">{equipo.ubicacionInterna}</span> : null}
        </div>
      </div>

      <section aria-label={textos.portal.datosEquipo} className="hoja grid grid-cols-2 gap-4 p-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-texto-2">{textos.portal.ultimoArreglo}</p>
          <p className="numeros font-semibold">
            {ultimoArreglo ? fechaCorta(ultimoArreglo.visita?.finalizadaEn ?? ultimoArreglo.ticket.creadoEn) : textos.portal.sinArreglos}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-texto-2">{textos.portal.proximaVisitaEquipo}</p>
          <p className="numeros font-semibold first-letter:uppercase">{proxima ? cuandoVa(proxima) : textos.portal.sinVisitaEquipo}</p>
        </div>
      </section>

      {puedeReportar && equipo.activo ? (
        <BotonEnlace href={`/local/nuevo?equipo=${equipo.id}`} tamano="grande" className="w-full" icono={<Megaphone className="size-5" />}>
          {textos.botones.reportarProblema}
        </BotonEnlace>
      ) : null}

      <section aria-labelledby="pedidos-equipo" className="flex flex-col gap-3">
        <h2 id="pedidos-equipo" className="text-xl font-semibold">{`${textos.portal.pedidosEquipo} (${pedidos.length})`}</h2>
        {pedidos.length === 0 ? <p className="text-texto-2">{textos.portal.sinPedidosEquipo}</p> : null}
        <ul className="flex flex-col gap-3">
          {/* Los abiertos primero. */}
          {[...abiertos, ...pedidos.filter((p) => !abiertos.includes(p))].map((p) => (
            <TarjetaPedido key={p.ticket.id} pedido={p} />
          ))}
        </ul>
      </section>

      <details className="hoja group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 p-4 text-lg font-semibold">
          {textos.portal.datosEquipo}
          <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 pb-4">
          {datos
            .filter(([, v]) => v)
            .map(([etiqueta, valor]) => (
              <div key={etiqueta} className="contents">
                <dt className="text-texto-2">{etiqueta}</dt>
                <dd className="numeros [overflow-wrap:anywhere]">{valor}</dd>
              </div>
            ))}
        </dl>
      </details>
    </>
  );
}
