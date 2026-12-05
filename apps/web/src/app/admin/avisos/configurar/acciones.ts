'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { avisosDisponibles } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoAvisos {
  mensaje?: string;
}

/** Guarda sí o no para cada aviso que le corresponde a la persona (los demás no se tocan). */
export async function guardarMisAvisos(_previo: EstadoAvisos, formulario: FormData): Promise<EstadoAvisos> {
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const valores = Object.fromEntries(avisosDisponibles(permisos).map((c) => [c, formulario.get(c) === 'si']));
  const res = await (await repositorio()).guardarPreferenciasAvisos(empresa.id, valores);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/avisos/configurar');
  redirect('/admin/avisos/configurar?guardado=1');
}
