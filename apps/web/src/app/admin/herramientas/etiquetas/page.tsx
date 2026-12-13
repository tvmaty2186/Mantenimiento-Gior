import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { qrHerramienta } from '@/lib/etiquetas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';

export const metadata: Metadata = { title: 'Etiquetas de herramientas' };

/**
 * Hoja de etiquetas QR de las herramientas (ADR 081), para imprimir en A4 y pegar en cada una.
 * Con `?id=`: solo esa herramienta. Sin `id`: todas menos las dadas de baja, ordenadas por código.
 */
export default async function PaginaEtiquetasHerramientas({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'herramientas.ver') || puede(permisos, 'herramientas.administrar'))) notFound();
  const { id } = await searchParams;
  const repo = await repositorio();
  const herramientas = (await repo.herramientas(empresa.id))
    .filter((h) => (id ? h.id === id : h.estado !== 'baja'))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));
  const etiquetas = await Promise.all(herramientas.map(async (h) => ({ herramienta: h, svg: await qrHerramienta(h.id) })));

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <BotonEnlace href={id ? `/admin/herramientas/${id}` : '/admin/herramientas'} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
        {etiquetas.length > 0 ? <BotonImprimir /> : null}
      </div>
      <div className="print:hidden">
        <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.etiquetasHerramientas}</h1>
        <p className="mt-1 text-texto-2">{textos.ayudas.etiquetasHerramientas}</p>
      </div>
      {etiquetas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinHerramientasEtiquetas}</Alerta>
      ) : (
        <ul
          aria-label={textos.titulos.etiquetasHerramientas}
          className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4 print:grid-cols-4 print:gap-3"
        >
          {etiquetas.map(({ herramienta, svg }) => (
            // Más chicas que las de equipos (unos 4,5 × 6 cm): van pegadas en la herramienta.
            <li
              key={herramienta.id}
              className="flex break-inside-avoid flex-col items-center gap-1 rounded-lg border-2 border-black bg-white p-2 text-center text-black"
            >
              <div
                role="img"
                aria-label={`Código QR de la herramienta ${herramienta.codigo}`}
                className="w-full max-w-32 [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <p className="numeros text-lg font-bold">{herramienta.codigo}</p>
              <p className="text-sm font-semibold [overflow-wrap:anywhere]">{herramienta.nombre}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
