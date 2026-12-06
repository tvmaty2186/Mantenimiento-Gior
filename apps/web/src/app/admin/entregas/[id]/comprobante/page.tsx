import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { VerFirma, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { CATEGORIA_ARTICULO, cantidadConUnidad, codigoEntrega } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Comprobante de entrega' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-sm text-texto-2">{etiqueta}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/**
 * Comprobante de una entrega ya recibida (ADR 053): qué se entregó, quién lo recibió, firma, hora del servidor y
 * huella SHA-256. Se imprime o se guarda como PDF desde el navegador. Lo ve quien ve la entrega.
 */
export default async function PaginaComprobanteEntrega({ params }: { params: Promise<{ id: string }> }) {
  const { empresa } = await contexto();
  if (!empresa) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const entrega = await repo.entrega(empresa.id, id);
  if (!entrega || !entrega.recepcion) notFound();
  const r = entrega.recepcion;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BotonEnlace href={`/admin/entregas/${entrega.id}`} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
        <BotonImprimir />
        <p className="text-sm text-texto-2">{textos.ayudas.comprobanteEntrega}</p>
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
              <h1 className="text-2xl font-semibold">{textos.titulos.comprobanteEntrega}</h1>
            </div>
          </div>
          <p className="numeros text-sm text-texto-2">
            {textos.etiquetas.emitidoEl} {fechaHora(new Date().toISOString())}
          </p>
        </header>

        <p className="text-xl font-semibold">{codigoEntrega(entrega.numero)}</p>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Dato etiqueta={textos.etiquetas.tecnico}>{entrega.tecnicoNombre}</Dato>
          <Dato etiqueta={textos.etiquetas.retiraEn}>{entrega.sitioNombre}</Dato>
          <Dato etiqueta={textos.etiquetas.fecha}>{fechaHora(r.horaServidor)}</Dato>
          <Dato etiqueta={textos.etiquetas.entregadaPor}>{r.entregadoPorNombre}</Dato>
          <Dato etiqueta={textos.etiquetas.recibio}>{r.nombreRecibe}</Dato>
          {entrega.nota ? <Dato etiqueta={textos.etiquetas.nota}>{entrega.nota}</Dato> : null}
        </dl>

        <section aria-label={textos.titulos.queSeEntrega} className="flex flex-col gap-3 break-inside-avoid-page border-t border-borde pt-4">
          <h2 className="text-lg font-semibold">{textos.titulos.queSeEntrega}</h2>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-borde text-sm text-texto-2">
                <th className="py-2 pr-4 font-semibold">{textos.etiquetas.cantidad}</th>
                <th className="py-2 pr-4 font-semibold">{textos.etiquetas.articulo}</th>
                <th className="py-2 font-semibold">{textos.etiquetas.categoria}</th>
              </tr>
            </thead>
            <tbody>
              {entrega.items.map((i, n) => (
                <tr key={n} className="border-b border-borde last:border-0">
                  <td className="numeros py-2 pr-4 font-semibold">{cantidadConUnidad(i.cantidad, i.unidad)}</td>
                  <td className="py-2 pr-4 [overflow-wrap:anywhere]">
                    {i.codigo ? `${i.codigo} · ` : ''}
                    {i.nombre}
                  </td>
                  <td className="py-2">{CATEGORIA_ARTICULO[i.categoria]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-label={textos.titulos.recepcion} className="flex flex-col gap-3 break-inside-avoid-page border-t border-borde pt-4">
          <h2 className="text-lg font-semibold">{textos.titulos.recepcion}</h2>
          {r.firma ? (
            <VerFirma trazos={r.firma} etiqueta={`${textos.etiquetas.firma}: ${r.nombreRecibe}`} />
          ) : (
            <p className="text-texto-2">{textos.etiquetas.firmaEscrita}</p>
          )}
          <p className="numeros break-all text-sm text-texto-2">SHA-256: {r.hash}</p>
        </section>
      </article>
    </div>
  );
}
