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

/** El tilde "Seguir las 24 horas" del técnico (ADR 152). */
export async function guardarSeguimiento(_previo: EstadoTecnico, formulario: FormData): Promise<EstadoTecnico> {
  const id = String(formulario.get('id') ?? '');
  const { empresa } = await contexto();
  if (!empresa || !id) return { mensaje: 'Recargá la página y volvé a intentar.' };
  const repo = await repositorio();
  const r = await repo.guardarSeguimiento24h(empresa.id, id, formulario.get('seguir24h') === 'si');
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/tecnicos/${id}`);
  return { ok: true };
}
