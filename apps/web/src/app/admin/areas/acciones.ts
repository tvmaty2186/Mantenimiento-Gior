'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer } from '@/lib/validacion';

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Ingresá el nombre del área.').max(60, 'Usá hasta 60 caracteres.'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Elegí un color.'),
});

export interface EstadoNuevaArea {
  ok?: boolean;
  /** Id y nombre de la creada: la ficha del técnico la agrega a la lista ya elegida (ADR 058). */
  creada?: { id: string; nombre: string };
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function crearArea(_previo: EstadoNuevaArea, formulario: FormData): Promise<EstadoNuevaArea> {
  const r = esquema.safeParse(leer(formulario, ['nombre', 'color']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.crearArea(empresa.id, r.data.nombre, r.data.color);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/areas');
  return { ok: true, creada: { id: resultado.datos.id, nombre: r.data.nombre } };
}

export interface EstadoArea {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Cambia nombre, color o si está activa. */
export async function guardarArea(_previo: EstadoArea, formulario: FormData): Promise<EstadoArea> {
  const r = esquema.safeParse(leer(formulario, ['nombre', 'color']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const id = String(formulario.get('id') ?? '');
  const version = Number(formulario.get('version'));
  if (!id || !Number.isInteger(version)) return { mensaje: 'Recargá la página y volvé a intentar.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.guardarArea(empresa.id, id, { ...r.data, activo: formulario.get('activo') === 'on' }, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/areas');
  return { ok: true };
}
