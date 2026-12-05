'use server';

import { revalidatePath } from 'next/cache';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoTecnico {
  ok?: boolean;
  mensaje?: string;
}

/** Guarda especialidades y locales de un técnico (reemplaza las listas). */
export async function guardarPerfil(_previo: EstadoTecnico, formulario: FormData): Promise<EstadoTecnico> {
  const id = String(formulario.get('id') ?? '');
  const ids = (campo: string) => formulario.getAll(campo).map(String).filter(Boolean);
  const { empresa } = await contexto();
  if (!empresa || !id) return { mensaje: 'Recargá la página y volvé a intentar.' };
  const repo = await repositorio();
  const r = await repo.guardarPerfilTecnico(empresa.id, id, ids('especialidades'), ids('locales'));
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/tecnicos');
  revalidatePath(`/admin/tecnicos/${id}`);
  return { ok: true };
}
