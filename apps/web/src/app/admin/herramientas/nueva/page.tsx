import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioHerramienta } from '../Formularios';

export const metadata: Metadata = { title: 'Nueva herramienta' };

export default async function PaginaNuevaHerramienta() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'herramientas.administrar')) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/herramientas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevaHerramienta} ayuda={textos.ayudas.herramientas} />
      <section className="hoja p-5">
        <FormularioHerramienta />
      </section>
    </div>
  );
}
