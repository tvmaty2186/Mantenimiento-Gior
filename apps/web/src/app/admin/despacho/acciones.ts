'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { MODOS_DESPACHO } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer } from '@/lib/validacion';

export interface EstadoDespacho {
  mensaje?: string;
  errores?: Record<string, string>;
}

const esquema = z.object({
  modo: z.enum(MODOS_DESPACHO, { message: 'Elegí cómo se asignan.' }),
  minutosRespuesta: z.coerce
    .number({ message: 'Poné un número.' })
    .int('Usá un número entero.')
    .min(5, 'Mínimo 5 minutos.')
    .max(480, 'Máximo 480 minutos.'),
});

export async function guardarConfigDespacho(_previo: EstadoDespacho, formulario: FormData): Promise<EstadoDespacho> {
  const r = esquema.safeParse(leer(formulario, ['modo', 'minutosRespuesta']));
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const v = String(formulario.get('version') ?? '');
  const res = await (await repositorio()).guardarConfigDespacho(
    empresa.id,
    { ...r.data, ticketsAOt: formulario.get('ticketsAOt') === 'si' },
    v === '' ? null : Number(v),
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/despacho');
  redirect('/admin/despacho?guardado=1');
}
