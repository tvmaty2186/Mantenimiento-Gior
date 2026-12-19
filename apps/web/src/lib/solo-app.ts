import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { PermisosEfectivos } from '@gior/shared';
import { modoDemo } from './datos';
import { COOKIE_PRUEBAS_TECNICO_WEB, usaSoloApp } from './portal';

/**
 * Los técnicos solo entran a la app, no al sistema ni al portal (ADR 136): si abren la web, van a "Entrá desde la app".
 * En modo demo, las pruebas de punta a punta pueden seguir entrando con la cookie de pruebas.
 */
export async function soloDesdeLaApp(permisos: PermisosEfectivos, esSuperadmin: boolean | undefined): Promise<void> {
  if (esSuperadmin || !usaSoloApp(permisos)) return;
  if (modoDemo() && (await cookies()).get(COOKIE_PRUEBAS_TECNICO_WEB)?.value === '1') return;
  redirect('/solo-app');
}
