import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEquipo } from '../FormularioEquipo';

export const metadata: Metadata = { title: 'Nuevo equipo' };

export default async function PaginaNuevoEquipo({ searchParams }: { searchParams: Promise<{ local?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.crear')) notFound();
  const { local } = await searchParams;
  const repo = await repositorio();
  const [locales, areas] = await Promise.all([repo.locales(empresa.id), repo.areas(empresa.id)]);
  const activos = locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }));
  const volver = local ? `/admin/locales/${local}` : '/admin/equipos';
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <BotonEnlace href={volver} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoEquipo} />
      <FormularioEquipo equipo={null} locales={activos} areas={areas} localInicial={local} editable />
    </div>
  );
}
