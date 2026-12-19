import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { CompartirEnlace } from './CompartirEnlace';

export const metadata: Metadata = { title: 'Enlaces para compartir' };

/** Enlaces de la app de técnicos, el portal de los locales y el panel, listos para mandar (ADR 123). */
export default async function PaginaEnlaces() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'usuarios.invitar')) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.enlaces} ayuda={textos.ayudas.enlaces} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
        <CompartirEnlace tipo="app" titulo={textos.titulos.enlaceApp} ayuda={textos.ayudas.enlaceApp} />
        <CompartirEnlace tipo="portal" titulo={textos.titulos.enlacePortal} ayuda={textos.ayudas.enlacePortal} />
        <CompartirEnlace tipo="panel" titulo={textos.titulos.enlacePanel} ayuda={textos.ayudas.enlacePanel} />
      </div>
    </div>
  );
}
