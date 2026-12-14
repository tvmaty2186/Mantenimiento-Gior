import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEmpresa } from '../FormularioEmpresa';

export const metadata: Metadata = { title: 'Nueva empresa' };

export default async function PaginaNuevaEmpresa() {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaEmpresa} ayuda={textos.ayudas.empresas} />
      <section className="hoja p-5">
        <FormularioEmpresa modo="nueva" />
      </section>
    </div>
  );
}
