import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioSitio } from '../FormularioSitio';

export const metadata: Metadata = { title: 'Nuevo sitio' };

export default async function PaginaNuevoSitio() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar')) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevoSitio} ayuda={textos.ayudas.sitios} />
      <section className="hoja p-5">
        <FormularioSitio />
      </section>
    </div>
  );
}
