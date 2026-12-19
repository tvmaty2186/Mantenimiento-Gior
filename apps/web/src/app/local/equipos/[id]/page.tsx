import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Megaphone } from 'lucide-react';
import { fechaLatina, puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ESTADO_EQUIPO } from '@/componentes/estados';
import { TarjetaPedido } from '../../TarjetaPedido';
import { datosPortal } from '../../portal';

export const metadata: Metadata = { title: 'Equipo' };

/** Ficha del equipo en el portal (ADR 126): sus datos, sus pedidos y Reportar un problema con el equipo elegido. */
export default async function PaginaEquipoPortal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { empresa, permisos, repo, locales } = await datosPortal();
  if (!puede(permisos, 'equipos.ver')) notFound();
  const equipo = await repo.equipo(empresa.id, id);
  if (!equipo || !locales.some((l) => l.id === equipo.localId)) notFound();
  const pedidos = (await repo.tickets(empresa.id))
    .filter((t) => t.equipoId === equipo.id)
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  const datos: Array<[string, string | null]> = [
    [textos.etiquetas.codigo, equipo.codigo],
    [textos.etiquetas.tipo, equipo.tipo],
    [textos.etiquetas.marca, equipo.marca],
    [textos.etiquetas.modelo, equipo.modelo],
    [textos.etiquetas.nroSerie, equipo.nroSerie],
    [textos.etiquetas.ubicacionInterna, equipo.ubicacionInterna],
    [textos.etiquetas.garantiaHasta, equipo.garantiaHasta ? fechaLatina(equipo.garantiaHasta) : null],
  ];
  const puedeReportar = puede(permisos, 'tickets.crear', 'locales_asignados');

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{equipo.nombre}</h1>
        <div className="flex flex-wrap items-center gap-2 text-texto-2">
          <Insignia tono={ESTADO_EQUIPO[equipo.estado].tono}>{ESTADO_EQUIPO[equipo.estado].texto}</Insignia>
          <span>{equipo.localNombre}</span>
        </div>
      </div>
      {puedeReportar && equipo.activo ? (
        <BotonEnlace href={`/local/nuevo?equipo=${equipo.id}`} tamano="grande" className="w-full" icono={<Megaphone className="size-5" />}>
          {textos.botones.reportarProblema}
        </BotonEnlace>
      ) : null}

      <section aria-labelledby="datos-equipo" className="hoja flex flex-col gap-3 p-4">
        <h2 id="datos-equipo" className="text-xl font-semibold">{textos.portal.datosEquipo}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {datos
            .filter(([, v]) => v)
            .map(([etiqueta, valor]) => (
              <div key={etiqueta} className="contents">
                <dt className="text-texto-2">{etiqueta}</dt>
                <dd className="numeros [overflow-wrap:anywhere]">{valor}</dd>
              </div>
            ))}
        </dl>
      </section>

      <section aria-labelledby="pedidos-equipo" className="flex flex-col gap-3">
        <h2 id="pedidos-equipo" className="text-xl font-semibold">{`${textos.portal.pedidosEquipo} (${pedidos.length})`}</h2>
        {pedidos.length === 0 ? <p className="text-texto-2">{textos.portal.sinPedidosEquipo}</p> : null}
        <ul className="flex flex-col gap-3">
          {pedidos.map((t) => (
            <TarjetaPedido key={t.id} ticket={t} variosLocales={false} />
          ))}
        </ul>
      </section>
    </>
  );
}
