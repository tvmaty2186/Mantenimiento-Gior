'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoControlStock {
  mensaje?: string;
}

/** Activa o no el control de stock de la empresa (ADR 083). La base decide quién puede (configuracion.administrar). */
export async function guardarControlStock(_previo: EstadoControlStock, formulario: FormData): Promise<EstadoControlStock> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).guardarUsoStock(empresa.id, formulario.get('usaStock') === 'si');
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin', 'layout');
  redirect('/admin/mi-empresa?stock=1');
}
