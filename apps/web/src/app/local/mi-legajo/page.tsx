import type { Metadata } from 'next';
import { MiLegajo } from '@/componentes/legajo/MiLegajo';

export const metadata: Metadata = { title: 'Mi legajo' };

/** Mi legajo del encargado, sin salir del portal (ADR 125). */
export default async function PaginaMiLegajoLocal({ searchParams }: { searchParams: Promise<{ guardado?: string; bienvenida?: string }> }) {
  const q = await searchParams;
  return <MiLegajo volver="/local/mi-legajo" guardado={!!q.guardado} bienvenida={!!q.bienvenida} />;
}
