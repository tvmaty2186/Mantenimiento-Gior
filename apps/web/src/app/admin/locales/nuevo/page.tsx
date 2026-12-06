import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { volverSeguro } from '@/lib/volver';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLocal } from '../FormularioLocal';

export const metadata: Metadata = { title: 'Nuevo local' };

export default async function PaginaNuevoLocal({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.crear', 'empresa')) notFound();
  // Desde la lista de otra planilla (ADR 058): "Volver" y "Guardar y volver" regresan a esa planilla.
  const volver = volverSeguro((await searchParams).volver);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href={volver ?? '/admin/locales'} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoLocal} />
      <FormularioLocal local={null} editable puedeValidar={puede(permisos, 'locales.validar_ubicacion', 'empresa')} volver={volver} />
    </div>
  );
}
