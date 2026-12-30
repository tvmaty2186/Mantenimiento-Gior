'use server';

import { revalidatePath } from 'next/cache';
import { avisoObligatorio, avisosDisponibles } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import type { SuscripcionWeb } from '@/lib/datos/tipos';

export interface EstadoAvisos {
  mensaje?: string;
}

/** Marca los avisos como leídos: todos (portal) o los del grupo que se está viendo (panel, ADR 158). */
export async function leerTodos(formulario: FormData) {
  const { empresa } = await contexto();
  if (!empresa) return;
  const grupo = formulario.get('grupo');
  await (await repositorio()).leerNotificaciones(empresa.id, null, grupo === 'hacer' || grupo === 'saber' ? grupo : undefined);
  revalidatePath('/admin', 'layout');
  revalidatePath('/local', 'layout');
}

/**
 * Guarda sí o no para cada aviso que le corresponde a la persona (los demás no se tocan). Se llama sola en cada cambio
 * de Mis avisos (ADR 182): no hay botón Guardar.
 */
export async function guardarMisAvisos(elegidos: Record<string, boolean>): Promise<EstadoAvisos> {
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const valores = Object.fromEntries(
    avisosDisponibles(permisos).filter((c) => !avisoObligatorio(c) && typeof elegidos?.[c] === 'boolean').map((c) => [c, elegidos[c] === true]),
  );
  const res = await (await repositorio()).guardarPreferenciasAvisos(empresa.id, valores);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/avisos/configurar');
  revalidatePath('/local/avisos/configurar');
  return {};
}

/** El navegador de este celular empieza a recibir avisos (Web Push, ADR 125). */
export async function activarAvisosWeb(suscripcion: SuscripcionWeb): Promise<{ ok: boolean; mensaje?: string }> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).registrarSuscripcionWeb(empresa.id, {
    endpoint: String(suscripcion.endpoint ?? ''),
    p256dh: String(suscripcion.p256dh ?? ''),
    auth: String(suscripcion.auth ?? ''),
  });
  return res.ok ? { ok: true } : { ok: false, mensaje: res.mensaje };
}

/** Deja de mandar avisos a este navegador. */
export async function desactivarAvisosWeb(endpoint: string): Promise<{ ok: boolean }> {
  const res = await (await repositorio()).quitarSuscripcionWeb(String(endpoint ?? ''));
  return { ok: res.ok };
}
