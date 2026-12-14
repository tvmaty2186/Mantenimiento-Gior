import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioConfig } from './FormularioConfig';

export const metadata: Metadata = { title: 'Configurar seguimiento' };

export default async function PaginaConfigSeguimiento() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'configuracion.administrar')) notFound();
  const config = await (await repositorio()).configSeguimiento(empresa.id);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.configSeguimiento} ayuda={textos.ayudas.configSeguimiento} />
      <section className="hoja p-5">
        <FormularioConfig config={config} />
      </section>
    </div>
  );
}
