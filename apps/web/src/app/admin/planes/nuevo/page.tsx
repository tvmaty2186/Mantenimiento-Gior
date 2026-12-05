import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe } from '@/lib/fechas';
import { FormularioPlan } from '../FormularioPlan';
import { opcionesPlan } from '../datos';

export const metadata: Metadata = { title: 'Nuevo plan preventivo' };

export default async function PaginaNuevoPlan() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'planes.administrar')) notFound();
  const repo = await repositorio();
  const opciones = await opcionesPlan(repo, empresa.id);
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/planes" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoPlan} ayuda={textos.ayudas.planes} />
      <FormularioPlan {...opciones} hoy={diaDe(new Date())} />
    </div>
  );
}
