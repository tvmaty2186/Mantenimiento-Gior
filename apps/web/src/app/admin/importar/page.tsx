import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede, type TipoImportacion } from '@gior/shared';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { Importador } from './Importador';

export const metadata: Metadata = { title: 'Importar desde Excel' };

export default async function PaginaImportar() {
  const { empresa, permisos } = await contexto();
  const tipos: TipoImportacion[] = [];
  if (puede(permisos, 'locales.crear', 'empresa')) tipos.push('locales');
  if (puede(permisos, 'equipos.crear')) tipos.push('equipos');
  if (!empresa || tipos.length === 0) notFound();
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Encabezado titulo={textos.titulos.importar} ayuda={textos.ayudas.importar} />
      <Importador tipos={tipos} />
    </div>
  );
}
