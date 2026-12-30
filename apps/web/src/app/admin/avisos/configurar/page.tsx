import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { contexto } from '@/lib/contexto';
import { ConfigurarAvisos } from '@/componentes/avisos/ConfigurarAvisos';

export const metadata: Metadata = { title: 'Mis avisos' };

/** Cada persona elige qué avisos recibe (ADR 030). */
export default async function PaginaMisAvisos() {
  const { empresa, permisos } = await contexto();
  if (!empresa) notFound();
  return <ConfigurarAvisos empresaId={empresa.id} permisos={permisos} base="/admin" />;
}
