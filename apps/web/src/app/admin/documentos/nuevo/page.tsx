import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioDocumento } from '../FormularioDocumento';
import { opcionesDocumento } from '../datos';

export const metadata: Metadata = { title: 'Nuevo documento' };

export default async function PaginaNuevoDocumento({ searchParams }: { searchParams: Promise<{ local?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar'))) notFound();
  const { local } = await searchParams;
  const repo = await repositorio();
  const opciones = await opcionesDocumento(repo, empresa.id);
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/documentos" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoDocumento} ayuda={textos.ayudas.documentos} />
      <FormularioDocumento {...opciones} localInicial={opciones.locales.some((l) => l.id === local) ? local : undefined} />
    </div>
  );
}
