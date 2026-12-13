import { redirect } from 'next/navigation';
import { contexto } from '@/lib/contexto';
import { usaPortalLocal } from '@/lib/portal';

/** Cada uno entra a lo suyo: el encargado a su local (ADR 068), el resto al panel. */
export default async function Inicio() {
  const { permisos } = await contexto();
  redirect(usaPortalLocal(permisos) ? '/local' : '/admin');
}
