'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer } from '@/lib/validacion';

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Escribí cómo le dicen.').max(40, 'Usá hasta 40 caracteres.'),
  patente: z
    .string()
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .refine((v) => v === '' || (v.length >= 5 && v.length <= 10), 'Revisá la patente: AB123CD o ABC123.'),
  modelo: z.string().trim().max(60, 'Usá hasta 60 caracteres.'),
});

export interface EstadoVehiculo {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

/** Agrega un vehículo o cambia uno que ya está (con su versión, para no pisar lo que cambió otro). */
export async function guardarVehiculo(_previo: EstadoVehiculo, formulario: FormData): Promise<EstadoVehiculo> {
  const r = esquema.safeParse(leer(formulario, ['nombre', 'patente', 'modelo']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const res = await (await repositorio()).guardarVehiculo(
    empresa.id,
    id,
    { nombre: r.data.nombre.replace(/\s+/g, ' '), patente: r.data.patente || null, modelo: r.data.modelo || null, activo: id === null || formulario.get('activo') === 'on' },
    id ? Number(formulario.get('version')) : null,
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/vehiculos');
  revalidatePath('/admin/tecnicos', 'layout');
  return { ok: true, mensaje: textos.mensajes.vehiculoGuardado };
}
