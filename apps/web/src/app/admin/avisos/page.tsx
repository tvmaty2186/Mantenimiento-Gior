import type { Metadata } from 'next';
import { ListaAvisos } from '@/componentes/avisos/ListaAvisos';
import { AvisosCelular } from '@/componentes/avisos/AvisosCelular';
import { repositorio } from '@/lib/datos';

export const metadata: Metadata = { title: 'Avisos' };

/** Avisos del panel, con "Avisos en esta PC o celular" (Web Push, ADR 125 y 145). */
export default async function PaginaAvisos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const clavePublica = await (await repositorio()).clavePublicaAvisosWeb();
  return <ListaAvisos base="/admin" grupo={ver === 'saber' ? 'saber' : 'hacer'} abajo={<AvisosCelular clavePublica={clavePublica} panel ayuda="/admin/ayuda/mis-avisos" />} />;
}
