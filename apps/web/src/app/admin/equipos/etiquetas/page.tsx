import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { qrEquipo } from '@/lib/etiquetas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { BotonImprimir } from '@/componentes/BotonImprimir';

export const metadata: Metadata = { title: 'Etiquetas QR' };

/**
 * Hoja de etiquetas QR de todos los equipos activos de un local (ADR 077), para imprimir en A4
 * y pegar en cada equipo. Sin local: los de toda la empresa, ordenados por local.
 */
export default async function PaginaEtiquetas({ searchParams }: { searchParams: Promise<{ local?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.ver')) notFound();
  const { local } = await searchParams;
  const repo = await repositorio();
  const equipos = (await repo.equipos(empresa.id, local || undefined))
    .filter((e) => e.activo)
    .sort((a, b) => a.localNombre.localeCompare(b.localNombre, 'es') || (a.codigo ?? '').localeCompare(b.codigo ?? '', 'es'));
  const etiquetas = await Promise.all(equipos.map(async (e) => ({ equipo: e, svg: await qrEquipo(e.codigoQr) })));

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <BotonEnlace href={local ? `/admin/locales/${local}` : '/admin/equipos'} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
        {etiquetas.length > 0 ? <BotonImprimir /> : null}
      </div>
      <div className="print:hidden">
        <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.etiquetasQr}</h1>
        <p className="mt-1 text-texto-2">{textos.ayudas.etiquetasQr}</p>
      </div>
      {etiquetas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinEquiposEtiquetas}</Alerta>
      ) : (
        <ul aria-label={textos.titulos.etiquetasQr} className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4 print:grid-cols-3 print:gap-3">
          {etiquetas.map(({ equipo, svg }) => (
            // Cada etiqueta mide unos 6 × 8 cm al imprimir y no se corta entre hojas.
            <li
              key={equipo.id}
              className="flex break-inside-avoid flex-col items-center gap-1 rounded-lg border-2 border-black bg-white p-3 text-center text-black"
            >
              <div
                role="img"
                aria-label={`Código QR del equipo ${equipo.codigo}`}
                className="w-full max-w-44 [&>svg]:h-auto [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <p className="numeros text-xl font-bold">{equipo.codigo}</p>
              <p className="font-semibold [overflow-wrap:anywhere]">{equipo.nombre}</p>
              <p className="text-sm [overflow-wrap:anywhere]">{equipo.localNombre}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
