import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MiLegajo } from '@/componentes/legajo/MiLegajo';
import { contexto } from '@/lib/contexto';
import { usaPortalLocal } from '@/lib/portal';

export const metadata: Metadata = { title: 'Mi legajo' };

/** Mi legajo (ADR 093): la persona ve y completa sus datos. Llega acá al aceptar la invitación. */
export default async function PaginaMiLegajo({ searchParams }: { searchParams: Promise<{ guardado?: string; bienvenida?: string }> }) {
  const q = await searchParams;
  // El encargado lo ve dentro de su portal (ADR 125), también al llegar desde la invitación.
  if (usaPortalLocal((await contexto()).permisos)) redirect(q.bienvenida ? '/local/mi-legajo?bienvenida=1' : '/local/mi-legajo');
  return <MiLegajo volver="/admin/mi-legajo" guardado={!!q.guardado} bienvenida={!!q.bienvenida} />;
}
