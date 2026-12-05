'use server';

import { revalidatePath } from 'next/cache';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export async function leerTodos() {
  const { empresa } = await contexto();
  if (!empresa) return;
  await (await repositorio()).leerNotificaciones(empresa.id, null);
  revalidatePath('/admin', 'layout');
}
