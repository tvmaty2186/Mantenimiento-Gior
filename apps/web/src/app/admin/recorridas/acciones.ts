'use server';

import { redirect } from 'next/navigation';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

export type EstadoRecorrida = { mensaje?: string; errores?: { local?: string; formulario?: string } };

/**
 * Nueva recorrida (ADR 114): crea la OT del local a nombre de quien la hace, ya en curso, con el formulario
 * elegido, y lleva directo a completarlo.
 */
export async function empezarRecorrida(_previo: EstadoRecorrida, datos: FormData): Promise<EstadoRecorrida> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const local = String(datos.get('local') ?? '');
  const formulario = String(datos.get('formulario') ?? '');
  const errores: EstadoRecorrida['errores'] = {};
  if (!local) errores.local = 'Elegí el local.';
  if (!formulario) errores.formulario = 'Elegí el formulario.';
  if (errores.local || errores.formulario) return { errores };
  const repo = await repositorio();
  const r = await repo.iniciarRecorrida(empresa.id, local, formulario);
  if (!r.ok) return { mensaje: r.mensaje };
  const [ofid] = await repo.formulariosOrden(empresa.id, r.datos.id);
  redirect(ofid ? `/admin/ordenes/${r.datos.id}/formularios/${encodeURIComponent(ofid.id)}` : `/admin/ordenes/${r.datos.id}`);
}
