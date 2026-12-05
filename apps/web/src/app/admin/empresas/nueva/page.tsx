import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEmpresa } from '../FormularioEmpresa';

export const metadata: Metadata = { title: 'Nueva empresa' };

export default async function PaginaNuevaEmpresa() {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/empresas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevaEmpresa} ayuda={textos.ayudas.empresas} />
      <section className="hoja p-5">
        <FormularioEmpresa modo="nueva" />
      </section>
    </div>
  );
}
