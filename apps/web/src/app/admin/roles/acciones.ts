'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ALCANCES, esCodigoPermiso } from '@gior/shared';
import { repositorio, type PermisoAsignado, type Resultado } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

const esquemaPermisos = z.array(
  z.object({
    permiso: z.string().refine(esCodigoPermiso, 'Permiso desconocido'),
    alcance: z.enum(ALCANCES),
  }),
);

export async function guardarPermisosRol(
  rolId: string,
  permisos: PermisoAsignado[],
  version: number,
): Promise<Resultado<{ version: number }>> {
  const datos = esquemaPermisos.safeParse(permisos);
  if (!datos.success || !Number.isInteger(version)) {
    return { ok: false, codigo: 'validacion', mensaje: 'Los datos enviados no son válidos.' };
  }
  const repo = await repositorio();
  const r = await repo.guardarPermisosRol(rolId, datos.data as PermisoAsignado[], version);
  if (r.ok) revalidatePath('/admin', 'layout');
  return r;
}

const esquemaRol = z.object({
  nombre: z.string().trim().min(1, 'Ingresá un nombre para el rol.').max(60, 'Usá un nombre de hasta 60 caracteres.'),
  descripcion: z.string().trim().max(250, 'Usá una descripción de hasta 250 caracteres.'),
  copiarDe: z.string().optional(),
});

export interface EstadoNuevoRol {
  ok?: boolean;
  errores?: { nombre?: string | undefined; descripcion?: string | undefined };
  mensaje?: string;
}

export async function crearRol(_previo: EstadoNuevoRol, formulario: FormData): Promise<EstadoNuevoRol> {
  const r = esquemaRol.safeParse({
    nombre: formulario.get('nombre') ?? '',
    descripcion: formulario.get('descripcion') ?? '',
    copiarDe: formulario.get('copiarDe') || undefined,
  });
  if (!r.success) {
    const e = z.flattenError(r.error).fieldErrors;
    return { errores: { nombre: e.nombre?.[0], descripcion: e.descripcion?.[0] } };
  }
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const resultado = await repo.crearRol(empresa.id, r.data.nombre, r.data.descripcion, r.data.copiarDe ?? null);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/roles');
  return { ok: true };
}
