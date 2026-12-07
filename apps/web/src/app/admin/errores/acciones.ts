'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo } from '@/lib/validacion';

export interface EstadoFormError {
  mensaje?: string;
  ok?: string;
  version?: number;
  errores?: Record<string, string>;
}

const esquema = z.object({
  estado: z.enum(['nuevo', 'revisando', 'resuelto', 'ignorado']),
  nota: z.string().trim().max(1000, 'Usá hasta 1000 caracteres.'),
  issue: z
    .string()
    .trim()
    .regex(/^#?\d{0,9}$/, 'Escribí solo el número del issue.'),
});

/** Estado, nota e issue de GitHub de un error (ADR 064). Solo el superadministrador. */
export async function guardarEstadoError(id: string, version: number, previo: EstadoFormError, formulario: FormData): Promise<EstadoFormError> {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const r = esquema.safeParse({
    estado: formulario.get('estado') ?? '',
    nota: formulario.get('nota') ?? '',
    issue: formulario.get('issue') ?? '',
  });
  if (!r.success) return { ...previo, errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.', ok: undefined };
  const numero = r.data.issue.replace('#', '');
  const res = await (await repositorio()).cambiarEstadoError(
    id,
    { estado: r.data.estado, nota: r.data.nota || null, issueNumero: numero ? Number(numero) : null },
    previo.version ?? version,
  );
  if (!res.ok) return { ...previo, mensaje: res.mensaje, ok: undefined, errores: undefined };
  revalidatePath('/admin/errores');
  return { version: res.datos.version, ok: textos.mensajes.estadoErrorGuardado };
}
