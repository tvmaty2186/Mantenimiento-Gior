import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioDeposito } from '../../FormularioDeposito';

export const metadata: Metadata = { title: 'Depósito' };

export default async function PaginaDeposito({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'articulos.administrar')) notFound();
  const { id } = await params;
  const repo = await repositorio();
  const [depositos, tecnicos] = await Promise.all([repo.depositos(empresa.id), repo.tecnicos(empresa.id)]);
  const deposito = depositos.find((d) => d.id === id);
  if (!deposito) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/stock/depositos" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={deposito.nombre} />
      <section aria-label={deposito.nombre} className="hoja p-5">
        <FormularioDeposito key={deposito.version} deposito={deposito} tecnicos={tecnicos} />
      </section>
    </div>
  );
}
