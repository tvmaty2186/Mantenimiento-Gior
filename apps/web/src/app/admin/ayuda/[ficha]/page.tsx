import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos } from '@gior/ui';
import { Encabezado } from '@/componentes/Encabezado';
import { VistaFicha } from '@/componentes/ayuda/VistaFicha';
import { contexto } from '@/lib/contexto';
import { veFicha } from '@/lib/manual/indice';
import { MANUAL } from '@/lib/manual/leer';

export const metadata: Metadata = { title: textos.ayuda.titulo };

export default async function PaginaFichaAyuda({ params }: { params: Promise<{ ficha: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  const { ficha: id } = await params;
  const ficha = MANUAL.find((f) => f.id === id);
  if (!ficha || !veFicha(ficha, { permisos, esSuperadmin: sesion.esSuperadmin, usaStock: empresa?.usaStock ?? true })) notFound();
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={ficha.titulo} />
      <VistaFicha ficha={ficha} />
    </div>
  );
}
