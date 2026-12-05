import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { NuevoFormulario } from './NuevoFormulario';

export const metadata: Metadata = { title: 'Nuevo formulario' };

export default async function PaginaNuevoFormulario() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'formularios.editar')) notFound();
  const areas = await (await repositorio()).areas(empresa.id);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/formularios" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoFormulario} ayuda={textos.ayudas.nuevoFormulario} />
      <NuevoFormulario areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))} />
    </div>
  );
}
