import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioArticulo } from '../../FormularioArticulo';

export const metadata: Metadata = { title: 'Nuevo artículo' };

export default async function PaginaNuevoArticulo() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'articulos.administrar')) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/stock" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoArticulo} ayuda={textos.ayudas.stock} />
      <FormularioArticulo />
    </div>
  );
}
