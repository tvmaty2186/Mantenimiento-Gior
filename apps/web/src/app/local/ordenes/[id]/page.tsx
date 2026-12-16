import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { SeccionConformidad } from '@/componentes/conformidad/SeccionConformidad';
import { TrabajoOt } from '@/componentes/portal/TrabajoOt';

export const metadata: Metadata = { title: 'Trabajo en el local' };

/**
 * Una OT del local vista por el encargado (ADR 110): llega desde los avisos ("OT nueva en tu local", "va un
 * técnico", "terminada"). Si salió de un pedido suyo, abre el pedido; si no (preventivas), muestra el trabajo y
 * deja firmar la conformidad cuando corresponde.
 */
export default async function PaginaTrabajoLocal({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ conformidad?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver', 'locales_asignados')) notFound();
  const repo = await repositorio();
  const orden = await repo.orden(empresa.id, id);
  if (!orden) notFound();
  const ticketId = orden.ticketId ?? (await repo.tickets(empresa.id)).find((t) => t.otId === id)?.id;
  if (ticketId) redirect(`/local/tickets/${encodeURIComponent(ticketId)}`);
  const [ot, conformidades] = await Promise.all([repo.otParaConformidad(empresa.id, id), repo.conformidades(empresa.id, id)]);
  return (
    <>
      <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{orden.titulo}</h1>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="hoja flex flex-col gap-2 p-4">
            <p className="[overflow-wrap:anywhere]">
              {orden.localNombre}
              {orden.equipos.length > 0 ? ` · ${orden.equipos.map((e) => e.nombre).join(', ')}` : ''}
            </p>
            {orden.descripcion ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{orden.descripcion}</p> : null}
          </section>
          <TrabajoOt orden={orden} />
        </div>
        {ot ? (
          <SeccionConformidad
            ordenId={id}
            ot={ot}
            conformidades={conformidades}
            volverA={`/local/ordenes/${id}`}
            nombreInicial={sesion.nombre}
            enDispositivoTecnico={false}
            firmada={!!q.conformidad}
          />
        ) : (
          <p className="text-texto-2">{textos.mensajes.sinConformidad}</p>
        )}
      </div>
    </>
  );
}
