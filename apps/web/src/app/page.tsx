import { redirect } from 'next/navigation';
import { contexto } from '@/lib/contexto';
import { usaPortalLocal } from '@/lib/portal';
import { soloDesdeLaApp } from '@/lib/solo-app';

/** Cada uno entra a lo suyo: el encargado a su local (ADR 068), el técnico a la app (ADR 136), el resto al panel. */
export default async function Inicio() {
  const { permisos, sesion } = await contexto();
  await soloDesdeLaApp(permisos, sesion.esSuperadmin);
  redirect(usaPortalLocal(permisos) ? '/local' : '/admin');
}
