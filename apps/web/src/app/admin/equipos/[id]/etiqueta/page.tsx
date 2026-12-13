import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { qrEquipo } from '@/lib/etiquetas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';

export const metadata: Metadata = { title: 'Etiqueta QR' };

export default async function PaginaEtiqueta({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.ver')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const equipo = await repo.equipo(empresa.id, id);
  if (!equipo) notFound();
  const svg = await qrEquipo(equipo.codigoQr);

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <BotonEnlace href={`/admin/equipos/${id}`} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
        <BotonImprimir />
      </div>
      <div className="print:hidden">
        <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.etiquetaQr}</h1>
        <p className="mt-1 text-texto-2">{textos.ayudas.etiquetaQr}</p>
      </div>
      {/* Etiqueta de 6 × 8 cm aprox. al imprimir */}
      <div className="flex w-full max-w-72 flex-col items-center gap-2 rounded-lg border-2 border-texto bg-white p-4 text-center text-black">
        <div
          role="img"
          aria-label={`Código QR del equipo ${equipo.codigo}`}
          className="w-full max-w-56 [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="numeros text-2xl font-bold">{equipo.codigo}</p>
        <p className="font-semibold [overflow-wrap:anywhere]">{equipo.nombre}</p>
        <p className="text-sm [overflow-wrap:anywhere]">{equipo.localNombre}</p>
      </div>
    </div>
  );
}
