import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { contexto } from '@/lib/contexto';
import { ConfigurarAvisos } from '@/componentes/avisos/ConfigurarAvisos';

export const metadata: Metadata = { title: 'Mis avisos' };

/** Cada persona elige qué avisos recibe (ADR 030). */
export default async function PaginaMisAvisos({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa) notFound();
  const { guardado } = await searchParams;
  return <ConfigurarAvisos empresaId={empresa.id} permisos={permisos} guardado={!!guardado} base="/admin" />;
}
