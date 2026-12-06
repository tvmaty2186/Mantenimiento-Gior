import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { volverSeguro } from '@/lib/volver';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEquipo } from '../FormularioEquipo';

export const metadata: Metadata = { title: 'Nuevo equipo' };

export default async function PaginaNuevoEquipo({ searchParams }: { searchParams: Promise<{ local?: string; volver?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'equipos.crear')) notFound();
  const { local, volver: volverPedido } = await searchParams;
  // Desde la lista de otra planilla (ADR 058): "Volver" y "Guardar y volver" regresan a esa planilla.
  const volverA = volverSeguro(volverPedido);
  const repo = await repositorio();
  const [locales, areas] = await Promise.all([repo.locales(empresa.id), repo.areas(empresa.id)]);
  const activos = locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }));
  const volver = volverA ?? (local ? `/admin/locales/${local}` : '/admin/equipos');
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href={volver} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevoEquipo} />
      <FormularioEquipo equipo={null} locales={activos} areas={areas} localInicial={local} editable volver={volverA} />
    </div>
  );
}
