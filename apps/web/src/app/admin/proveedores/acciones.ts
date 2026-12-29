'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoProveedor {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribí el nombre.').max(80, 'Usá hasta 80 caracteres.'),
  telefono: z
    .string()
    .trim()
    .max(30, 'Usá hasta 30 caracteres.')
    .refine((v) => v.replace(/\D/g, '').length >= 6, 'Escribí el teléfono, con código de área.'),
  notas: textoOpcional(500, 'Notas'),
});

/** Agrega un proveedor o cambia uno que ya está (ADR 164). */
export async function guardarProveedor(_previo: EstadoProveedor, formulario: FormData): Promise<EstadoProveedor> {
  const r = esquema.safeParse(leer(formulario, ['nombre', 'telefono', 'notas']));
  const especialidades = [...new Set(formulario.getAll('especialidades').map(String).filter(Boolean))];
  const errores = { ...(r.success ? {} : erroresPorCampo(r.error)), ...(especialidades.length ? {} : { especialidades: 'Elegí al menos una especialidad.' }) };
  if (!r.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const repo = await repositorio();
  const resultado = await repo.guardarProveedor(
    empresa.id,
    id,
    { ...r.data, especialidades, paraSupervisor: formulario.get('paraSupervisor') === 'on', activo: id ? formulario.get('activo') === 'on' : true },
    id ? Number(formulario.get('version')) : null,
  );
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/proveedores');
  return { ok: true, mensaje: textos.proveedores.guardado };
}
