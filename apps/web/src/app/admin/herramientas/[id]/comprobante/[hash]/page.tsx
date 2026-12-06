import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { VerFirma, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';
import { fechaHora } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Comprobante de herramienta' };

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-sm text-texto-2">{etiqueta}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/**
 * Comprobante de entrega (préstamo o asignación) o de devolución de una herramienta (ADR 053).
 * El movimiento se busca por su huella SHA-256; solo los firmados tienen comprobante. Lo ve quien ve la herramienta.
 */
export default async function PaginaComprobanteHerramienta({ params }: { params: Promise<{ id: string; hash: string }> }) {
  const { empresa } = await contexto();
  if (!empresa) notFound();
  const p = await params;
  const id = decodeURIComponent(p.id);
  const repo = await repositorio();
  const h = await repo.herramienta(empresa.id, id);
  if (!h) notFound();
  const m = h.historial.find((x) => x.hash === p.hash && x.nombreFirma && (x.tipo === 'entrega' || x.tipo === 'devolucion'));
  if (!m) notFound();
  const titulo = m.tipo === 'entrega' ? textos.titulos.comprobanteEntregaHerramienta : textos.titulos.comprobanteDevolucion;

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <BotonEnlace href={`/admin/herramientas/${encodeURIComponent(h.id)}`} variante="terciario" icono={<ArrowLeft className="size-5" />}>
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
              <h1 className="text-2xl font-semibold">{titulo}</h1>
            </div>
          </div>
          <p className="numeros text-sm text-texto-2">
            {textos.etiquetas.emitidoEl} {fechaHora(new Date().toISOString())}
          </p>
        </header>

        <p className="text-xl font-semibold [overflow-wrap:anywhere]">
          {h.codigo} · {h.nombre}
        </p>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {h.marca ? <Dato etiqueta={textos.etiquetas.marca}>{h.marca}</Dato> : null}
          {h.nroSerie ? <Dato etiqueta={textos.etiquetas.nroSerie}>{h.nroSerie}</Dato> : null}
          <Dato etiqueta={textos.etiquetas.tecnico}>{m.tecnicoNombre ?? '—'}</Dato>
          <Dato etiqueta={textos.etiquetas.fecha}>{fechaHora(m.horaServidor)}</Dato>
          <Dato etiqueta={textos.etiquetas.registradoPor}>{m.usuarioNombre}</Dato>
          {m.venceEn ? <Dato etiqueta={textos.etiquetas.devolverAntes}>{fechaHora(m.venceEn)}</Dato> : null}
          {m.comentario ? <Dato etiqueta={textos.etiquetas.nota}>{m.comentario}</Dato> : null}
        </dl>

        <section aria-label={textos.etiquetas.firma} className="flex flex-col gap-3 break-inside-avoid-page border-t border-borde pt-4">
          <h2 className="text-lg font-semibold">{textos.etiquetas.firma}</h2>
          {m.firma ? (
            <VerFirma trazos={m.firma} etiqueta={`${textos.etiquetas.firma}: ${m.nombreFirma ?? ''}`} />
          ) : (
            <p className="text-texto-2">
              {textos.etiquetas.firmaEscrita}: {m.nombreFirma}
            </p>
          )}
          <p className="numeros break-all text-sm text-texto-2">SHA-256: {m.hash}</p>
        </section>
      </article>
    </div>
  );
}
