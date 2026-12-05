import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLocal } from '../FormularioLocal';

export const metadata: Metadata = { title: 'Nuevo local' };

export default async function PaginaNuevoLocal() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.crear', 'empresa')) notFound();
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/locales" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoLocal} />
      <FormularioLocal local={null} editable puedeValidar={puede(permisos, 'locales.validar_ubicacion', 'empresa')} />
    </div>
  );
}
