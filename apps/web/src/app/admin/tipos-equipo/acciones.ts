'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer } from '@/lib/validacion';

/** Tipos de equipo (ADR 111): la lista del campo Tipo de los equipos y de los formularios. */
const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribí el nombre del tipo.').max(60, 'Usá hasta 60 caracteres.'),
});

const RUTAS = ['/admin/tipos-equipo', '/admin/equipos', '/admin/formularios'];

export interface EstadoTipoEquipo {
  ok?: boolean;
  /** El creado: la lista del equipo lo deja elegido. */
  creado?: { id: string; nombre: string };
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function crearTipoEquipo(_previo: EstadoTipoEquipo, formulario: FormData): Promise<EstadoTipoEquipo> {
  const r = esquema.safeParse(leer(formulario, ['nombre']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.crearTipoEquipo(empresa.id, r.data.nombre);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  for (const ruta of RUTAS) revalidatePath(ruta);
  return { ok: true, creado: { id: resultado.datos.id, nombre: r.data.nombre.replace(/\s+/g, ' ') } };
}

/** Cambia el nombre o si está activo. Renombrar lo cambia en sus equipos y formularios. */
export async function guardarTipoEquipo(_previo: EstadoTipoEquipo, formulario: FormData): Promise<EstadoTipoEquipo> {
  const r = esquema.safeParse(leer(formulario, ['nombre']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const id = String(formulario.get('id') ?? '');
  const version = Number(formulario.get('version'));
  if (!id || !Number.isInteger(version)) return { mensaje: 'Recargá la página y volvé a intentar.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.guardarTipoEquipo(empresa.id, id, { nombre: r.data.nombre, activo: formulario.get('activo') === 'on' }, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  for (const ruta of RUTAS) revalidatePath(ruta);
  return { ok: true };
}
