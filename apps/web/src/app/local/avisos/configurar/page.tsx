import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { contexto } from '@/lib/contexto';
import { ConfigurarAvisos } from '@/componentes/avisos/ConfigurarAvisos';

export const metadata: Metadata = { title: 'Mis avisos' };

/** Qué avisos recibe el encargado, sin salir del portal (ADR 125). */
export default async function PaginaMisAvisosLocal({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa) notFound();
  const { guardado } = await searchParams;
  return <ConfigurarAvisos empresaId={empresa.id} permisos={permisos} guardado={!!guardado} base="/local" />;
}
