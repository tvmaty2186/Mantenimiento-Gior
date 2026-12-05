'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { repositorio } from '@/lib/datos';
import { COOKIE_EMPRESA, contexto } from '@/lib/contexto';

export async function salir() {
  const repo = await repositorio();
  await repo.salir();
  (await cookies()).delete(COOKIE_EMPRESA);
  redirect('/ingresar');
}

export async function cambiarEmpresa(empresaId: string) {
  const { empresas } = await contexto();
  if (!empresas.some((e) => e.id === empresaId)) return;
  (await cookies()).set(COOKIE_EMPRESA, empresaId, { httpOnly: true, sameSite: 'lax', path: '/' });
  revalidatePath('/admin', 'layout');
}

/** Guarda una preferencia de pantalla del usuario (doc 11 §15). */
export async function guardarPreferencia(clave: string, valor: unknown, porEmpresa = true) {
  if (!/^[a-z_]+(:[a-z0-9_]+)?$/.test(clave)) return;
  if (JSON.stringify(valor).length > 32_000) return;
  const { empresa } = await contexto();
  const repo = await repositorio();
  await repo.guardarPreferencia(clave, valor, porEmpresa ? (empresa?.id ?? null) : null);
}
