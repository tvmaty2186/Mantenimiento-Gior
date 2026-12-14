import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { repositorio } from '@/lib/datos';
import { sugerenciasLocal } from '@/lib/locales';
import { volverSeguro } from '@/lib/volver';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLocal } from '../FormularioLocal';

export const metadata: Metadata = { title: 'Nuevo local' };

export default async function PaginaNuevoLocal({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'locales.crear', 'empresa')) notFound();
  // Desde la lista de otra planilla (ADR 058): "Volver" y "Guardar y volver" regresan a esa planilla.
  const volver = volverSeguro((await searchParams).volver);
  const sugerencias = sugerenciasLocal(await (await repositorio()).locales(empresa.id));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevoLocal} />
      <FormularioLocal local={null} editable puedeValidar={puede(permisos, 'locales.validar_ubicacion', 'empresa')} volver={volver} sugerencias={sugerencias} />
    </div>
  );
}
