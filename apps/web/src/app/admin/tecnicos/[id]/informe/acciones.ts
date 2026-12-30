'use server';

import { revalidatePath } from 'next/cache';
import { puede } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export interface EstadoRevision {
  ok?: boolean;
  mensaje?: string;
}

/** "Marcar revisado" en el informe diario (ADR 183). */
export async function revisarInforme(_previo: EstadoRevision, formulario: FormData): Promise<EstadoRevision> {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'informe_diario.ver')) return { mensaje: 'No tenés permiso para hacer esto.' };
  const tecnico = String(formulario.get('tecnico') ?? '');
  const fecha = String(formulario.get('fecha') ?? '');
  const comentario = String(formulario.get('comentario') ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !tecnico) return { mensaje: 'Faltan datos.' };
  if (comentario.length > 500) return { mensaje: 'Usá hasta 500 caracteres.' };
  const repo = await repositorio();
  const r = await repo.revisarInforme(empresa.id, tecnico, fecha, comentario || null);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/tecnicos/${tecnico}/informe`);
  revalidatePath('/admin/informes');
  revalidatePath('/admin');
  return { ok: true };
}
