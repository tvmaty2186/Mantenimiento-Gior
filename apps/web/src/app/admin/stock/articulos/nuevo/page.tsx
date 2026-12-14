import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioArticulo } from '../../FormularioArticulo';

export const metadata: Metadata = { title: 'Nuevo artículo' };

export default async function PaginaNuevoArticulo() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'articulos.administrar')) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevoArticulo} ayuda={textos.ayudas.stock} />
      <FormularioArticulo />
    </div>
  );
}
