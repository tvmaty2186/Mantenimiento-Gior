import type { Metadata } from 'next';
import { ListaAvisos } from '@/componentes/avisos/ListaAvisos';

export const metadata: Metadata = { title: 'Avisos' };

export default function PaginaAvisos() {
  return <ListaAvisos base="/admin" />;
}
