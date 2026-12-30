import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fechasDelAnio, puede, textoFrecuencia } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Calendario preventivo' };

/** Hasta esta cantidad por mes se muestran los días; con más, solo cuántos son (un plan diario o semanal). */
const MAX_DIAS_VISIBLES = 3;

const MESES = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-AR', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, i, 1))).replace('.', ''),
);
const MESES_LARGOS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-AR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, i, 1))),
);

export default async function PaginaCalendarioPreventivo({ searchParams }: { searchParams: Promise<{ anio?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'planes.administrar') || puede(permisos, 'planes.ver'))) notFound();
  const { anio: pedido } = await searchParams;
  const hoy = diaDe(new Date());
  const esteAnio = Number(hoy.slice(0, 4));
  const anio = pedido && /^\d{4}$/.test(pedido) && Math.abs(Number(pedido) - esteAnio) <= 10 ? Number(pedido) : esteAnio;
  const repo = await repositorio();
  const planes = await repo.planes(empresa.id);
  const filas = planes
    .filter((p) => p.activo)
    // Un plan "desde la realizada" (ADR 075) se proyecta desde su próxima fecha: es una estimación.
    .map((p) => ({ plan: p, meses: fechasDelAnio(p.desdeRealizada ? { ...p, fechaInicio: p.proximaFecha } : p, anio) }))
    .filter((f) => f.meses.some((m) => m.length > 0))
    .sort((a, b) => a.plan.localNombre.localeCompare(b.plan.localNombre, 'es') || a.plan.titulo.localeCompare(b.plan.titulo, 'es'));
  // Sin fechas este año: se busca el próximo año con preventivos (auditoría de diseño, hallazgo 18).
  const activos = planes.filter((p) => p.activo);
  const proximoAnio =
    filas.length === 0
      ? [1, 2].map((n) => anio + n).find((a) => activos.some((p) => fechasDelAnio(p.desdeRealizada ? { ...p, fechaInicio: p.proximaFecha } : p, a).some((m) => m.length > 0))) ?? null
      : null;
  const totales = MESES.map((_, i) => filas.reduce((n, f) => n + f.meses[i]!.length, 0));
  const mesActual = anio === esteAnio ? Number(hoy.slice(5, 7)) - 1 : -1;

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.calendarioPreventivo} ayuda={textos.ayudas.calendarioPreventivo} />
      <section aria-labelledby="anio" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="anio" className="numeros text-xl font-semibold">{anio}</h2>
          <nav aria-label="Años" className="flex flex-wrap gap-2">
            <BotonEnlace href={`/admin/planes/calendario?anio=${anio - 1}`} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.anioAnterior}
            </BotonEnlace>
            <BotonEnlace href={`/admin/planes/calendario?anio=${anio + 1}`} variante="secundario" icono={<ChevronRight className="size-5" />}>
              {textos.botones.anioSiguiente}
            </BotonEnlace>
          </nav>
        </div>
        {filas.length === 0 ? (
          proximoAnio ? (
            <Alerta tono="info">
              {textos.mensajes.proximosPreventivos.replace('{anio}', String(proximoAnio))}{' '}
              <Link href={`/admin/planes/calendario?anio=${proximoAnio}`} className="font-semibold text-marca underline underline-offset-4">
                {textos.botones.verAnio.replace('{anio}', String(proximoAnio))}
              </Link>
            </Alerta>
          ) : (
            <Alerta tono="info">{textos.mensajes.sinPlanesAnio}</Alerta>
          )
        ) : (
          <div className="hoja overflow-x-auto p-5">
            <table className="w-full min-w-[60rem] border-collapse text-left">
              <caption className="sr-only">
                {textos.titulos.calendarioPreventivo} {anio}
              </caption>
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.local}</th>
                  <th scope="col" className="py-2 pr-4">{textos.titulos.planes}</th>
                  {MESES.map((m, i) => (
                    <th
                      key={m}
                      scope="col"
                      className={`numeros px-1 py-2 text-center capitalize ${i === mesActual ? 'text-marca' : ''}`}
                      aria-current={i === mesActual ? 'date' : undefined}
                    >
                      <abbr title={MESES_LARGOS[i]} className="no-underline">{m}</abbr>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map(({ plan, meses }) => (
                  <tr key={plan.id} className="border-b border-borde last:border-0">
                    <td className="py-2 pr-4">{plan.localNombre}</td>
                    <th scope="row" className="py-2 pr-4 font-normal">
                      <Link href={`/admin/planes/${plan.id}`} className="font-semibold text-marca underline underline-offset-4">
                        {plan.titulo}
                      </Link>
                      <span className="block text-texto-2">
                        {[plan.equipoNombre, textoFrecuencia(plan.frecuencia, plan.cada)].filter(Boolean).join(' · ')}
                      </span>
                    </th>
                    {meses.map((fechas, i) => (
                      <td key={MESES[i]} className={`numeros px-1 py-2 text-center ${i === mesActual ? 'bg-marca-suave' : ''}`}>
                        {fechas.length === 0 ? null : fechas.length <= MAX_DIAS_VISIBLES ? (
                          fechas.map((f) => Number(f.slice(8))).join(', ')
                        ) : (
                          <span title={`${fechas.length} en ${MESES_LARGOS[i]}`}>{fechas.length}×</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-borde font-semibold">
                  <td className="py-2 pr-4" colSpan={2}>
                    {textos.etiquetas.totalDelMes}
                  </td>
                  {totales.map((n, i) => (
                    <td key={MESES[i]} className="numeros px-1 py-2 text-center">
                      {n || null}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
