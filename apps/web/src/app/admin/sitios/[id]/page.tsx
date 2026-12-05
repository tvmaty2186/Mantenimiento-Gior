import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { Mapa } from '@/componentes/Mapa';
import { FormularioSitio } from '../FormularioSitio';

export const metadata: Metadata = { title: 'Editar sitio' };

export default async function PaginaSitio({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar')) notFound();
  const { id } = await params;
  const sitio = (await (await repositorio()).sitios(empresa.id)).find((s) => s.id === id);
  if (!sitio) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/sitios" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={sitio.nombre} ayuda={textos.ayudas.sitios} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label={textos.titulos.editarSitio} className="hoja p-5">
          <FormularioSitio sitio={sitio} />
        </section>
        <section aria-labelledby="mapa-sitio" className="hoja flex flex-col gap-4 p-5">
          <h2 id="mapa-sitio" className="text-xl font-semibold">{textos.titulos.mapa}</h2>
          <Mapa etiqueta={sitio.nombre} zonas={[{ id: sitio.id, nombre: sitio.nombre, lat: sitio.lat, lng: sitio.lng, radioM: sitio.radioM, clases: sitio.tipos }]} />
        </section>
      </div>
    </div>
  );
}
