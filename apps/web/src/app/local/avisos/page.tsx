import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListaAvisos } from '@/componentes/avisos/ListaAvisos';
import { AvisosCelular } from '@/componentes/avisos/AvisosCelular';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export const metadata: Metadata = { title: 'Avisos' };

/** Avisos del encargado sin salir del portal, con "Avisos en este celular" (ADR 125). */
export default async function PaginaAvisosLocal() {
  const { empresa } = await contexto();
  if (!empresa) notFound();
  const clavePublica = await (await repositorio()).clavePublicaAvisosWeb();
  return <ListaAvisos base="/local" abajo={<AvisosCelular clavePublica={clavePublica} ayuda="/local/ayuda" />} />;
}
